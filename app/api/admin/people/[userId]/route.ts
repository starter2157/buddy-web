import { NextResponse } from 'next/server';
import { z } from 'zod';
import { SAVE_FAILED, apiError } from '@/lib/api';
import { cycleFromPairs, loadEveryone, loadLatestRun, loadPairs } from '@/lib/admin';
import { requireAdmin } from '@/lib/admin-guard';
import {
  CANNOT_DELETE_SELF,
  PERSON_NOT_FOUND,
  decideRosterChange,
  saveDraftCycle,
} from '@/lib/admin-roster';
import { removeFromCycle } from '@/lib/matching';
import { createAdminClient } from '@/lib/supabase/admin';

const userIdSchema = z.string().uuid();

const CYCLE_FAILED = 'ปรับผลการสุ่มฉบับร่างไม่สำเร็จ ยังไม่ได้ลบผู้เข้าร่วมคนนี้';

/**
 * Removes a participant for good. `profiles` and `assignments` both cascade
 * from `auth.users`, so deleting the account is enough to remove every trace.
 *
 * The draft draw is repaired *before* the account goes, so a failure half way
 * leaves the roster and the draw as they were rather than a cycle with a hole.
 */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ userId: string }> },
) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const parsed = userIdSchema.safeParse((await params).userId);
  if (!parsed.success) return apiError(PERSON_NOT_FOUND, 404);
  const userId = parsed.data;

  const {
    data: { user },
  } = await guard.supabase.auth.getUser();
  if (user?.id === userId) return apiError(CANNOT_DELETE_SELF, 409);

  const run = await loadLatestRun(guard.supabase);
  const decision = decideRosterChange(run);
  if (!decision.ok) return apiError(decision.message, decision.status);

  const people = await loadEveryone(guard.supabase);
  if (!people.some((person) => person.userId === userId)) {
    return apiError(PERSON_NOT_FOUND, 404);
  }

  const admin = createAdminClient();

  if (run?.status === 'draft') {
    const pairs = await loadPairs(guard.supabase, run.id);
    const cycle = cycleFromPairs(pairs);

    if (cycle.includes(userId)) {
      const left = removeFromCycle(cycle, userId);
      const remaining = people.filter((person) => person.userId !== userId);

      if (left.length < 2) {
        // A cycle needs two people. Fewer than that and the draft has nothing
        // left to describe, so it goes rather than being left malformed.
        const { error } = await admin.from('match_runs').delete().eq('id', run.id);
        if (error) return apiError(CYCLE_FAILED, 500);
      } else {
        const { error } = await saveDraftCycle(guard.supabase, run.id, remaining, left);
        if (error) return apiError(CYCLE_FAILED, 500);
      }
    }
  }

  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) return apiError(SAVE_FAILED, 500);

  return NextResponse.json({ ok: true });
}
