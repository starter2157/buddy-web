import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { apiError, validationError } from '@/lib/api';
import { cycleFromPairs, loadEveryone, loadLatestRun, loadPairs, toMatchablePeople } from '@/lib/admin';
import { requireAdmin, rpcError } from '@/lib/admin-guard';
import { saveDraftCycle } from '@/lib/admin-roster';
import { evaluateCycle, moveAfterInCycle } from '@/lib/matching';

const assignSchema = z.object({
  budder: z.string().uuid(),
  buddy: z.string().uuid(),
});

const NO_DRAFT = 'ยังไม่มีผลการสุ่มที่แก้ไขได้';
const CONFIRMED = 'ผลการจับคู่ยืนยันแล้ว หากต้องการแก้ไขให้สุ่มใหม่ก่อน';

/**
 * Makes one person the buddy of another on purpose.
 *
 * A run is a single cycle, so a buddy cannot be reassigned on its own without
 * splitting it. The chosen buddy is instead lifted out and set down directly
 * after their new budder, which leaves one whole cycle and moves nobody else.
 */
export async function POST(request: NextRequest) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const parsed = assignSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return validationError(parsed.error);

  const run = await loadLatestRun(guard.supabase);
  if (!run) return apiError(NO_DRAFT, 404);
  if (run.status !== 'draft') return apiError(CONFIRMED, 409);

  const [pairs, people] = await Promise.all([
    loadPairs(guard.supabase, run.id),
    loadEveryone(guard.supabase),
  ]);

  let cycle: string[];
  try {
    cycle = moveAfterInCycle(cycleFromPairs(pairs), parsed.data.budder, parsed.data.buddy);
  } catch (error) {
    return apiError(error instanceof Error ? error.message : 'กำหนดบัดดี้ไม่สำเร็จ', 400);
  }

  const { error } = await saveDraftCycle(guard.supabase, run.id, people, cycle);
  if (error) return rpcError(error);

  const evaluated = evaluateCycle(toMatchablePeople(people), cycle);
  return NextResponse.json({
    ok: true,
    stats: evaluated.stats,
    violations: evaluated.violations.length,
  });
}
