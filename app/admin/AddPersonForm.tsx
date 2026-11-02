'use client';

import { useEffect, useState } from 'react';
import {
  MessageFields,
  PersonalFields,
  type FormErrors,
  type ProfileFormValues,
} from '@/components/forms/ProfileFields';
import { submitJson } from '@/components/forms/submit';
import { emailForStudentId } from '@/lib/chula';
import { isStudentId } from '@/lib/faculty';

const EMPTY: ProfileFormValues = {
  prefix: '',
  firstName: '',
  lastName: '',
  nickname: '',
  studentId: '',
  year: '',
  instagram: '',
  messageToBudder: '',
  hint1: '',
  hint2: '',
};

/**
 * Entering a participant on their behalf. It is the same form a student fills
 * in, minus the consent box — the team is recording a decision made off-screen.
 * The address is shown rather than typed, because the database requires it to
 * be the student ID at the university domain.
 */
export function AddPersonForm({ onClose, onAdded }: { onClose: () => void; onAdded: () => void }) {
  const [values, setValues] = useState<ProfileFormValues>(EMPTY);
  const [errors, setErrors] = useState<FormErrors>({});
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [busy, onClose]);

  function change<K extends keyof ProfileFormValues>(field: K, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(undefined);
    setErrors({});

    const result = await submitJson('/api/admin/people', 'POST', {
      ...values,
      year: Number(values.year),
    });
    setBusy(false);

    if (result.ok) {
      onAdded();
      return;
    }
    setError(result.error);
    if (result.fields) setErrors(result.fields as FormErrors);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/40 p-5"
      onClick={() => !busy && onClose()}
    >
      <form
        onSubmit={handleSubmit}
        noValidate
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-person-title"
        className="my-auto flex w-full max-w-mobile flex-col gap-[22px] rounded-card-lg bg-card p-5 shadow-card-deep"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex flex-col gap-1">
          <h2 id="add-person-title" className="m-0 font-heading text-[20px] font-semibold">
            เพิ่มผู้เข้าร่วมด้วยตนเอง
          </h2>
          <p className="m-0 text-[14px] leading-relaxed text-muted">
            ใช้เมื่อมีคนลงทะเบียนไม่ทันหรือลงทะเบียนผ่านช่องทางอื่น
            ระบบจะสร้างบัญชีให้ด้วยอีเมลมหาวิทยาลัย และเจ้าตัวยังเข้าสู่ระบบด้วย Google ได้ตามปกติ
          </p>
        </div>

        {error ? (
          <p
            role="alert"
            className="m-0 rounded-input border-2 border-engineering bg-engineering-soft px-3.5 py-2.5 text-[14px] leading-relaxed text-engineering-text"
          >
            {error}
          </p>
        ) : null}

        <PersonalFields values={values} errors={errors} onChange={change} disabled={busy} />

        <p className="m-0 rounded-input bg-locked px-3.5 py-2.5 text-[13px] leading-relaxed text-muted">
          อีเมลที่จะใช้:{' '}
          <strong className="text-ink">
            {isStudentId(values.studentId) ? emailForStudentId(values.studentId) : '—'}
          </strong>
        </p>

        <MessageFields values={values} errors={errors} onChange={change} disabled={busy} />

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="min-h-touch rounded-input border-2 border-border bg-card px-4 font-heading text-[15px] text-ink disabled:opacity-60"
          >
            ยกเลิก
          </button>
          <button
            type="submit"
            disabled={busy}
            className="min-h-touch rounded-input bg-primary px-4 font-heading text-[15px] font-medium text-card disabled:opacity-60"
          >
            {busy ? 'กำลังเพิ่ม…' : 'เพิ่มผู้เข้าร่วม'}
          </button>
        </div>
      </form>
    </div>
  );
}
