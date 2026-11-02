import type { SupabaseClient } from '@supabase/supabase-js';
import type { AdminPerson } from './pairs';
import { cycleFromPairs, loadPairs, toMatchablePeople, type AdminRun } from './admin';
import { ROSTER_LOCKED } from './admin-messages';
import { evaluateCycle, removeFromCycle } from './matching';

export type RosterDecision = { ok: true } | { ok: false; message: string; status: number };

/**
 * Where someone with no profile belongs. A participant is sent to register;
 * a member of the team is not a participant, so they go to the admin page
 * rather than being pushed into a registration form they do not want.
 */
export function landingWithoutProfile(isAdmin: boolean): '/admin' | '/register' {
  return isAdmin ? '/admin' : '/register';
}

/**
 * The roster may only change while the draw is still a draft. Once a run is
 * confirmed, participants can already be looking at their buddy, so adding or
 * removing someone has to go through a fresh draw rather than quietly
 * rewriting what people have seen.
 */
export function decideRosterChange(run: Pick<AdminRun, 'status'> | null): RosterDecision {
  if (run?.status === 'confirmed') return { ok: false, message: ROSTER_LOCKED, status: 409 };
  return { ok: true };
}

/**
 * Stores a new cycle on the draft run, re-validated and with its statistics
 * recomputed, so what is written always describes what is written.
 */
export async function saveDraftCycle(
  supabase: SupabaseClient,
  runId: string,
  people: readonly AdminPerson[],
  cycle: string[],
): Promise<{ error: string | null }> {
  const evaluated = evaluateCycle(toMatchablePeople(people), cycle);

  const { error } = await supabase.rpc('admin_set_draft_cycle', {
    p_run: runId,
    p_cycle: evaluated.cycle,
    p_stats: {
      ...evaluated.stats,
      violations: evaluated.violations.length,
      feasible: evaluated.feasible,
    },
  });

  return { error: error?.message ?? null };
}

/**
 * Takes someone out of the draft draw and joins their two neighbours, or drops
 * the draft when too few people would be left for a cycle.
 *
 * Callers run this *before* removing the person, so a failure here leaves both
 * the roster and the draw as they were rather than a cycle with a hole in it.
 * `service` is the service-role client, needed only to delete a run outright.
 */
export async function repairDraftWithout(
  supabase: SupabaseClient,
  service: SupabaseClient,
  run: Pick<AdminRun, 'id' | 'status'> | null,
  people: readonly AdminPerson[],
  userId: string,
): Promise<{ error: string | null }> {
  if (run?.status !== 'draft') return { error: null };

  const cycle = cycleFromPairs(await loadPairs(supabase, run.id));
  if (!cycle.includes(userId)) return { error: null };

  const left = removeFromCycle(cycle, userId);

  if (left.length < 2) {
    // A cycle needs two people. Fewer than that and the draft has nothing left
    // to describe, so it goes rather than being left malformed.
    const { error } = await service.from('match_runs').delete().eq('id', run.id);
    return { error: error?.message ?? null };
  }

  const remaining = people.filter((person) => person.userId !== userId);
  return saveDraftCycle(supabase, run.id, remaining, left);
}
