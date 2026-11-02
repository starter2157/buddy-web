import type { SupabaseClient } from '@supabase/supabase-js';
import type { AdminPerson } from './pairs';
import { toMatchablePeople, type AdminRun } from './admin';
import { evaluateCycle } from './matching';

export const ROSTER_LOCKED =
  'ผลการจับคู่ยืนยันแล้ว หากต้องการเพิ่มหรือลบผู้เข้าร่วม ให้สุ่มใหม่ก่อน';
export const CANNOT_DELETE_SELF = 'ลบบัญชีของตัวเองไม่ได้';
export const PERSON_NOT_FOUND = 'ไม่พบผู้เข้าร่วมคนนี้';

export type RosterDecision = { ok: true } | { ok: false; message: string; status: number };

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
