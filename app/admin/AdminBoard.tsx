'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { submitJson } from '@/components/forms/submit';
import type { AdminData } from '@/lib/admin';
import { ROSTER_LOCKED } from '@/lib/admin-messages';
import { filterPairs, filterPeople, type AdminPerson, type RosterPerson } from '@/lib/pairs';
import { AddPersonForm } from './AddPersonForm';
import { ConfirmModal, type ConfirmRequest } from './ConfirmModal';
import { MatchPanel } from './MatchPanel';
import { PairsTable, type PairMode } from './PairsTable';
import { PeopleTable } from './PeopleTable';
import { SettingsCard } from './SettingsCard';
import { StaffCard } from './StaffCard';
import { StatTiles } from './StatTiles';

type Tab = 'pairs' | 'people';

const TABS: ReadonlyArray<{ id: Tab; label: string }> = [
  { id: 'pairs', label: 'คู่บัดดี้' },
  { id: 'people', label: 'รายชื่อผู้ลงทะเบียน' },
];

function fullName(person: AdminPerson): string {
  return `${person.nickname} (${person.firstName} ${person.lastName})`;
}

export function AdminBoard({ data, viewerId }: { data: AdminData; viewerId: string }) {
  const router = useRouter();

  const [tab, setTab] = useState<Tab>('pairs');
  const [query, setQuery] = useState('');
  const [peopleQuery, setPeopleQuery] = useState('');
  const [mode, setMode] = useState<PairMode>('swap');
  const [selected, setSelected] = useState<AdminPerson | null>(null);
  const [request, setRequest] = useState<ConfirmRequest | null>(null);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const visible = useMemo(() => filterPairs(data.pairs, query), [data.pairs, query]);
  const visiblePeople = useMemo(
    () => filterPeople(data.people, peopleQuery),
    [data.people, peopleQuery],
  );

  const confirmed = data.run?.status === 'confirmed';
  const me = useMemo(
    () => data.people.find((person) => person.userId === viewerId),
    [data.people, viewerId],
  );

  async function run(url: string, method: 'POST' | 'DELETE', body?: unknown) {
    setBusy(true);
    setError(undefined);

    const result = await submitJson(url, method, body);
    setBusy(false);
    setRequest(null);
    setSelected(null);

    if (result.ok) {
      router.refresh();
      return;
    }
    setError(result.error);
  }

  function askToRerun() {
    setRequest({
      title: 'สุ่มใหม่ทั้งหมด?',
      body: confirmed
        ? 'ผลเดิมยืนยันไปแล้ว การสุ่มใหม่จะสร้างผลฉบับร่างขึ้นมาแทน และผู้ใช้จะยังเห็นผลที่ยืนยันไว้จนกว่าจะกดยืนยันอีกครั้ง'
        : 'ผลการสุ่มฉบับร่างเดิมจะถูกแทนที่ทั้งหมด การแก้ไขคู่ที่ทำไว้จะหายไปด้วย',
      confirmLabel: 'สุ่มใหม่',
      tone: 'danger',
      onConfirm: () => run('/api/admin/match/rerun', 'POST'),
    });
  }

  function askToConfirm() {
    setRequest({
      title: 'ยืนยันผลการจับคู่?',
      body: 'เมื่อยืนยันแล้ว ผู้ใช้จะเห็นบัดดี้ของตัวเองทันทีที่ถึงเวลาประกาศ และจะเพิ่ม ลบ หรือแก้ไขคู่ไม่ได้จนกว่าจะสุ่มใหม่',
      confirmLabel: 'ยืนยันผล',
      tone: 'confirm',
      onConfirm: () => run('/api/admin/match/confirm', 'POST'),
    });
  }

  /** Both pair actions take two people, so the first click only selects. */
  function onPersonClick(person: AdminPerson) {
    if (selected?.userId === person.userId) {
      setSelected(null);
      return;
    }
    if (!selected) {
      setSelected(person);
      return;
    }

    const first = selected;
    if (mode === 'swap') {
      setRequest({
        title: 'สลับตำแหน่งสองคนนี้?',
        body: `${fullName(first)} จะย้ายไปอยู่ตำแหน่งของ ${fullName(person)} และสลับกัน ระบบจะตรวจสอบคู่ใหม่และคำนวณสถิติใหม่ให้`,
        confirmLabel: 'สลับตำแหน่ง',
        tone: 'danger',
        onConfirm: () => run('/api/admin/match/swap', 'POST', { a: first.userId, b: person.userId }),
      });
      return;
    }

    setRequest({
      title: 'กำหนดบัดดี้คู่นี้?',
      body: `${fullName(person)} จะกลายเป็นบัดดี้ของ ${fullName(first)} คนอื่นจะอยู่ตำแหน่งเดิม ระบบจะตรวจสอบคู่ใหม่และคำนวณสถิติใหม่ให้`,
      confirmLabel: 'กำหนดบัดดี้',
      tone: 'danger',
      onConfirm: () =>
        run('/api/admin/match/assign', 'POST', { budder: first.userId, buddy: person.userId }),
    });
  }

  function askToLeave() {
    setRequest({
      title: 'ถอนตัวออกจากกิจกรรม?',
      body: 'ข้อมูลการลงทะเบียนของคุณจะถูกลบ และคุณจะไม่ถูกจับคู่กับใคร บัญชีและสิทธิ์แอดมินยังอยู่เหมือนเดิม และลงทะเบียนใหม่ได้ภายหลัง',
      confirmLabel: 'ถอนตัว',
      tone: 'danger',
      onConfirm: () => run('/api/admin/leave', 'POST'),
    });
  }

  function askToDelete(person: RosterPerson) {
    setRequest({
      title: `ลบ ${person.nickname} ออกจากกิจกรรม?`,
      body: `ข้อมูลการลงทะเบียนของ ${fullName(person)} (${person.studentId}) จะถูกลบถาวรและกู้คืนไม่ได้ หากมีผลการสุ่มฉบับร่างอยู่ ระบบจะเชื่อมคู่ที่เหลือให้ใหม่`,
      confirmLabel: 'ลบถาวร',
      tone: 'danger',
      onConfirm: () => run(`/api/admin/people/${person.userId}`, 'DELETE'),
    });
  }

  return (
    <main className="mx-auto flex max-w-admin flex-col gap-6 px-6 pb-12 pt-7">
      <StatTiles totals={data.totals} />

      {error ? (
        <p
          role="alert"
          className="m-0 rounded-input border-2 border-engineering bg-engineering-soft px-4 py-3 text-[14px] leading-relaxed text-engineering-text"
        >
          {error}
        </p>
      ) : null}

      <div role="tablist" aria-label="มุมมองข้อมูล" className="flex flex-wrap gap-2">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`min-h-touch rounded-input border-2 px-4 font-heading text-[15px] ${
              tab === item.id
                ? 'border-brown bg-brown text-card'
                : 'border-border bg-card text-ink hover:text-ink'
            }`}
          >
            {item.label}
            {item.id === 'people' ? ` (${data.totals.total})` : null}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-start gap-6">
        {tab === 'pairs' ? (
          <PairsTable
            pairs={visible}
            shown={visible.length}
            total={data.pairs.length}
            query={query}
            onQuery={setQuery}
            mode={mode}
            onMode={(next) => {
              setMode(next);
              setSelected(null);
            }}
            selected={selected}
            onPersonClick={onPersonClick}
            disabled={busy || confirmed}
          />
        ) : (
          <PeopleTable
            people={visiblePeople}
            shown={visiblePeople.length}
            total={data.people.length}
            query={peopleQuery}
            onQuery={setPeopleQuery}
            onAdd={() => setAdding(true)}
            onDelete={askToDelete}
            disabled={busy || confirmed}
            lockedReason={confirmed ? ROSTER_LOCKED : undefined}
          />
        )}

        <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-5">
          <MatchPanel
            run={data.run}
            total={data.totals.total}
            onConfirm={askToConfirm}
            onRerun={askToRerun}
            disabled={busy}
          />
          <SettingsCard schedule={data.schedule} onSaved={() => router.refresh()} />
          <StaffCard
            me={me}
            onLeave={askToLeave}
            disabled={busy}
            lockedReason={confirmed ? ROSTER_LOCKED : undefined}
          />
        </aside>
      </div>

      {adding ? (
        <AddPersonForm
          onClose={() => setAdding(false)}
          onAdded={() => {
            setAdding(false);
            router.refresh();
          }}
        />
      ) : null}

      {request ? (
        <ConfirmModal request={request} busy={busy} onCancel={() => setRequest(null)} />
      ) : null}
    </main>
  );
}
