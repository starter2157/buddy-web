'use client';

import type { RosterPerson } from '@/lib/pairs';

/**
 * Whether the person running the activity is also being matched into it.
 *
 * Staff often register before they join the team, which puts them in the draw
 * alongside the students. This is where they take themselves back out — and
 * where they can see at a glance that they have.
 */
export function StaffCard({
  me,
  onLeave,
  disabled,
  lockedReason,
}: {
  me: RosterPerson | undefined;
  onLeave: () => void;
  disabled: boolean;
  lockedReason?: string;
}) {
  return (
    <section
      aria-label="สถานะของคุณในกิจกรรม"
      className="flex flex-col gap-3 rounded-card-lg bg-card p-5 shadow-card"
    >
      <h2 className="m-0 font-heading text-[17px] font-medium text-brown">คุณในกิจกรรมนี้</h2>

      {me ? (
        <>
          <p className="m-0 text-[14px] leading-relaxed">
            คุณลงทะเบียนไว้ในชื่อ <strong>{me.nickname}</strong> ({me.studentId}) และจะถูกจับคู่
            รวมกับผู้เข้าร่วมคนอื่น
          </p>
          <p className="m-0 text-[13px] leading-relaxed text-muted">
            ถ้าคุณเป็นทีมงานและไม่ได้ต้องการเข้าร่วมเอง ให้ถอนตัวออก ข้อมูลการลงทะเบียนจะถูกลบ
            แต่บัญชีและสิทธิ์แอดมินของคุณยังอยู่เหมือนเดิม
          </p>

          {lockedReason ? (
            <p
              role="status"
              className="m-0 rounded-input border-2 border-science bg-science-soft px-3.5 py-2.5 text-[13px] leading-relaxed text-science-text"
            >
              {lockedReason}
            </p>
          ) : (
            <button
              type="button"
              onClick={onLeave}
              disabled={disabled}
              className="min-h-touch rounded-input border-2 border-engineering bg-card px-4 font-heading text-[15px] text-engineering-text disabled:opacity-60"
            >
              ออกจากกิจกรรม
            </button>
          )}
        </>
      ) : (
        <>
          <p className="m-0 text-[14px] leading-relaxed">
            คุณไม่ได้เข้าร่วมกิจกรรมนี้ จึงไม่ถูกนำไปจับคู่กับใคร
          </p>
          <a
            href="/register"
            className="flex min-h-touch items-center justify-center rounded-input border-2 border-border bg-card px-4 font-heading text-[15px] text-ink no-underline hover:text-ink"
          >
            ลงทะเบียนเข้าร่วมเอง
          </a>
        </>
      )}
    </section>
  );
}
