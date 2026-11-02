import { NextResponse } from 'next/server';
import { SAVE_FAILED, apiError } from '@/lib/api';
import { loadEveryone, loadLatestRun } from '@/lib/admin';
import { requireAdmin } from '@/lib/admin-guard';
import { NOT_REGISTERED_YOURSELF } from '@/lib/admin-messages';
import { decideRosterChange, repairDraftWithout } from '@/lib/admin-roster';
import { createAdminClient } from '@/lib/supabase/admin';

const CYCLE_FAILED = 'ปรับผลการสุ่มฉบับร่างไม่สำเร็จ ยังไม่ได้ถอนตัวออกจากกิจกรรม';

/**
 * Withdraws the signed-in admin from the activity.
 *
 * Someone running the activity should not also be matched into it, but they
 * may well have registered before joining the team. This removes their profile
 * and nothing else: the account stays, so they remain signed in, and the
 * allowlist is keyed on their email, so they keep their admin access. They can
 * register again later if they change their mind.
 *
 * `profiles` has no delete policy — participants cannot remove their own row
 * from the app — so the row is removed with the service-role client, behind
 * the admin guard above.
 */
export async function POST() {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const {
    data: { user },
  } = await guard.supabase.auth.getUser();
  if (!user) return apiError(NOT_REGISTERED_YOURSELF, 404);

  const run = await loadLatestRun(guard.supabase);
  const decision = decideRosterChange(run);
  if (!decision.ok) return apiError(decision.message, decision.status);

  const people = await loadEveryone(guard.supabase);
  if (!people.some((person) => person.userId === user.id)) {
    return apiError(NOT_REGISTERED_YOURSELF, 404);
  }

  const service = createAdminClient();

  const repaired = await repairDraftWithout(guard.supabase, service, run, people, user.id);
  if (repaired.error) return apiError(CYCLE_FAILED, 500);

  const { error } = await service.from('profiles').delete().eq('user_id', user.id);
  if (error) return apiError(SAVE_FAILED, 500);

  return NextResponse.json({ ok: true });
}
