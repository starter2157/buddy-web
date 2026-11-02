'use client';

import { FACULTY_LABEL, FACULTY_STYLE } from '@/lib/faculty';
import type { RosterPerson } from '@/lib/pairs';
import { formatThaiDateTime } from '@/lib/time';

function SearchIcon() {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      className="shrink-0 stroke-muted"
      strokeWidth="2"
      strokeLinecap="round"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      className="stroke-card"
      strokeWidth="2.4"
      strokeLinecap="round"
    >
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </svg>
  );
}

export function PeopleTable({
  people,
  shown,
  total,
  query,
  onQuery,
  onAdd,
  onDelete,
  disabled,
  lockedReason,
}: {
  people: RosterPerson[];
  shown: number;
  total: number;
  query: string;
  onQuery: (value: string) => void;
  onAdd: () => void;
  onDelete: (person: RosterPerson) => void;
  disabled: boolean;
  lockedReason?: string;
}) {
  return (
    <section
      aria-label="รายชื่อผู้ลงทะเบียน"
      className="flex min-w-0 flex-[999_1_640px] flex-col gap-4 rounded-card-lg bg-card p-5 shadow-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="m-0 font-heading text-[22px] font-semibold">ผู้ลงทะเบียนทั้งหมด</h1>
        <button
          type="button"
          onClick={onAdd}
          disabled={disabled}
          className="flex min-h-touch items-center gap-2 rounded-input bg-primary px-4 font-heading text-[15px] text-card shadow-btn transition-transform active:translate-y-px disabled:opacity-60 disabled:shadow-none"
        >
          <PlusIcon />
          เพิ่มคนด้วยตนเอง
        </button>
      </div>

      {lockedReason ? (
        <p
          role="status"
          className="m-0 rounded-input border-2 border-science bg-science-soft px-3.5 py-2.5 text-[13px] leading-relaxed text-science-text"
        >
          {lockedReason}
        </p>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="people-search" className="text-[14px] font-medium">
          ค้นหา
        </label>
        <div className="flex min-h-field items-center gap-2 rounded-input border-2 border-border px-3">
          <SearchIcon />
          <input
            id="people-search"
            value={query}
            onChange={(event) => onQuery(event.target.value)}
            placeholder="ชื่อ นามสกุล ชื่อเล่น หรือรหัสนิสิต"
            className="min-h-touch flex-1 bg-transparent text-[16px] outline-none"
          />
        </div>
        <span className="text-[13px] text-muted">
          แสดง {shown} จาก {total} คน
        </span>
      </div>

      <div className="overflow-x-auto rounded-[14px] border-[1.5px] border-border-soft">
        <table className="w-full min-w-[760px] border-collapse text-[14px]">
          <thead>
            <tr className="bg-table-head text-left">
              <th scope="col" className="px-3.5 py-3 font-heading font-medium">
                ชื่อ
              </th>
              <th scope="col" className="px-3.5 py-3 font-heading font-medium">
                รหัสนิสิต
              </th>
              <th scope="col" className="px-3.5 py-3 font-heading font-medium">
                คณะ · ชั้นปี
              </th>
              <th scope="col" className="px-3.5 py-3 font-heading font-medium">
                Instagram
              </th>
              <th scope="col" className="px-3.5 py-3 font-heading font-medium">
                ลงทะเบียนเมื่อ
              </th>
              <th scope="col" className="px-3.5 py-3">
                <span className="sr-only">จัดการ</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {people.map((person) => (
              <tr key={person.userId} className="border-t-[1.5px] border-border-soft align-top">
                <td className="px-3.5 py-3">
                  <div className="flex flex-col gap-0.5">
                    <span className="font-heading text-[16px] font-medium">{person.nickname}</span>
                    <span>
                      {person.prefix === 'ไม่ระบุ' ? '' : person.prefix}
                      {person.firstName} {person.lastName}
                    </span>
                  </div>
                </td>
                <td className="px-3.5 py-3 tracking-[0.5px] text-muted">{person.studentId}</td>
                <td className="px-3.5 py-3">
                  <span
                    className={`rounded-full px-2 py-0.5 font-heading text-[12px] ${FACULTY_STYLE[person.faculty].solid}`}
                  >
                    {FACULTY_LABEL[person.faculty].short} · ปี {person.year}
                  </span>
                </td>
                <td className="px-3.5 py-3 text-muted">
                  {person.instagram ? `@${person.instagram}` : '—'}
                </td>
                <td className="px-3.5 py-3 text-[13px] text-muted">
                  {formatThaiDateTime(person.registeredAt)}
                </td>
                <td className="px-3.5 py-2.5">
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onDelete(person)}
                    className="min-h-[40px] rounded-[10px] border-[1.5px] border-engineering bg-card px-3 text-[13px] text-engineering-text disabled:opacity-60"
                  >
                    ลบ
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {people.length === 0 ? (
          <p className="m-0 p-7 text-center text-muted">
            {total === 0 ? 'ยังไม่มีผู้ลงทะเบียน' : `ไม่พบผลลัพธ์สำหรับ “${query}”`}
          </p>
        ) : null}
      </div>
    </section>
  );
}
