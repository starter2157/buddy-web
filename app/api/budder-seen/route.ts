import { NextResponse } from 'next/server';
import { UNAUTHENTICATED, apiError } from '@/lib/api';
import { createClient } from '@/lib/supabase/server';

const NOT_YET = 'ยังไม่ถึงเวลาเฉลยบัดเดอร์';

/**
 * Records that the signed-in participant has opened their budder reveal, so
 * every later visit goes straight to the named budder.
 *
 * The database decides everything: mark_budder_seen() refuses before
 * budder_reveal_at on its own clock, and only ever writes the caller's row.
 */
export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return apiError(UNAUTHENTICATED, 401);

  const { data, error } = await supabase.rpc('mark_budder_seen');
  if (error) return apiError('บันทึกไม่สำเร็จ กรุณาลองใหม่อีกครั้ง', 500);
  if (data !== true) return apiError(NOT_YET, 409);

  return NextResponse.json({ ok: true });
}
