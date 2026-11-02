import { NextResponse } from 'next/server';
import { z } from 'zod';
import { SAVE_FAILED, apiError } from '@/lib/api';
import { loadEveryone, loadLatestRun } from '@/lib/admin';
import { requireAdmin } from '@/lib/admin-guard';
import { CANNOT_DELETE_SELF, PERSON_NOT_FOUND } from '@/lib/admin-messages';
import { decideRosterChange, repairDraftWithout } from '@/lib/admin-roster';
import { createAdminClient } from '@/lib/supabase/admin';

const userIdSchema = z.string().uuid();

const CYCLE_FAILED = 'ปรับผลการสุ่มฉบับร่างไม่สำเร็จ ยังไม่ได้ลบผู้เข้าร่วมคนนี้';

/**
 * Removes a participant for good. `profiles` and `assignments` both cascade
 * from `auth.users`, so deleting the account is enough to remove every trace.
 *
 * Deleting yourself goes through /api/admin/leave instead: that withdraws you
 * from the draw while keeping the account you are signed in with.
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

  const service = createAdminClient();

  const repaired = await repairDraftWithout(guard.supabase, service, run, people, userId);
  if (repaired.error) return apiError(CYCLE_FAILED, 500);

  const { error } = await service.auth.admin.deleteUser(userId);
  if (error) return apiError(SAVE_FAILED, 500);

  return NextResponse.json({ ok: true });
}
