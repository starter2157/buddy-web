import { NextResponse, type NextRequest } from 'next/server';
import {
  ALREADY_REGISTERED,
  FACULTY_NOT_PARTICIPATING,
  SAVE_FAILED,
  UNIQUE_VIOLATION,
  apiError,
  validationError,
} from '@/lib/api';
import { cycleFromPairs, loadEveryone, loadLatestRun, loadPairs } from '@/lib/admin';
import { requireAdmin } from '@/lib/admin-guard';
import { decideRosterChange, saveDraftCycle } from '@/lib/admin-roster';
import { emailForStudentId } from '@/lib/chula';
import { facultyFromStudentId } from '@/lib/faculty';
import { insertIntoCycle } from '@/lib/matching';
import { adminAddPersonSchema } from '@/lib/schemas';
import { createAdminClient } from '@/lib/supabase/admin';

const CYCLE_FAILED =
  'เพิ่มผู้เข้าร่วมแล้ว แต่ปรับผลการสุ่มฉบับร่างไม่สำเร็จ กรุณาสุ่มใหม่อีกครั้ง';

/**
 * Adds a participant the team entered by hand.
 *
 * A profile cannot exist without an `auth.users` row, so this creates the
 * account first through the Admin API — the same path the seed script uses —
 * and then writes the profile. No password is set, so the account cannot be
 * signed into directly; when the student later signs in with Google on that
 * address, they land on this same row.
 */
export async function POST(request: NextRequest) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const parsed = adminAddPersonSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return validationError(parsed.error);

  const faculty = facultyFromStudentId(parsed.data.studentId);
  if (!faculty) {
    return apiError(FACULTY_NOT_PARTICIPATING, 400, { studentId: FACULTY_NOT_PARTICIPATING });
  }

  const run = await loadLatestRun(guard.supabase);
  const decision = decideRosterChange(run);
  if (!decision.ok) return apiError(decision.message, decision.status);

  const email = emailForStudentId(parsed.data.studentId);
  const admin = createAdminClient();

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    email_confirm: true,
  });

  if (createError || !created.user) {
    const taken = /already|exists|registered/i.test(createError?.message ?? '');
    return apiError(taken ? ALREADY_REGISTERED : SAVE_FAILED, taken ? 409 : 500, {
      ...(taken ? { studentId: ALREADY_REGISTERED } : {}),
    });
  }

  const { error: profileError } = await admin.from('profiles').insert({
    user_id: created.user.id,
    email,
    prefix: parsed.data.prefix,
    first_name: parsed.data.firstName,
    last_name: parsed.data.lastName,
    nickname: parsed.data.nickname,
    student_id: parsed.data.studentId,
    // Sent because the column is NOT NULL; the database derives it again from
    // the student ID regardless of what arrives here.
    faculty,
    year: parsed.data.year,
    instagram: parsed.data.instagram,
    message_to_budder: parsed.data.messageToBudder,
    hint_1: parsed.data.hint1,
    hint_2: parsed.data.hint2,
    consented_at: new Date().toISOString(),
  });

  if (profileError) {
    // Never leave an account behind without the profile it was made for.
    await admin.auth.admin.deleteUser(created.user.id);

    return profileError.code === UNIQUE_VIOLATION
      ? apiError(ALREADY_REGISTERED, 409, { studentId: ALREADY_REGISTERED })
      : apiError(SAVE_FAILED, 500);
  }

  // A draft draw has to keep describing the whole roster, so the new person is
  // placed into the cycle where they cost the least.
  if (run?.status === 'draft') {
    const [pairs, people] = await Promise.all([
      loadPairs(guard.supabase, run.id),
      loadEveryone(guard.supabase),
    ]);

    const grown = insertIntoCycle(
      people.map((person) => ({
        id: person.userId,
        faculty: person.faculty,
        prefix: person.prefix,
      })),
      cycleFromPairs(pairs),
      created.user.id,
    );

    const { error } = await saveDraftCycle(guard.supabase, run.id, people, grown);
    if (error) return apiError(CYCLE_FAILED, 500);
  }

  return NextResponse.json({ ok: true, userId: created.user.id }, { status: 201 });
}
