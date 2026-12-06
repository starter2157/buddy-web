'use client';

import { useEffect, useRef, useState } from 'react';
import { submitJson } from '@/components/forms/submit';
import { FacultyChip, YearChip } from '@/components/ui/Chip';
import { DashedNote } from '@/components/ui/Shell';
import type { RevealedBudder, RevealedBuddy } from '@/lib/home';
import { instagramUrl } from '@/lib/home';
import { BuddyCard, CARD_BORDER, CARD_HEADER, InstagramIcon } from './Reveal';

type Phase = 'ready' | 'opening' | 'shown';

/** How long the mystery person takes to flip before the full card replaces it. */
const FLIP_MS = 1200;

const CONFETTI = ['bg-primary', 'bg-science', 'bg-pharmacy', 'bg-engineering', 'bg-grass', 'bg-brown'];

/** Sixteen pieces, spread across the width with staggered starts. */
const PIECES = Array.from({ length: 16 }, (_, i) => ({
  left: `${4 + i * 6}%`,
  width: 6 + (i % 3) * 2,
  height: 10 + (i % 4) * 3,
  color: CONFETTI[i % CONFETTI.length]!,
  delay: `${((i * 7) % 10) * 0.09}s`,
}));

function Silhouette({ size }: { size: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className="absolute left-0 top-1 text-ink"
    >
      <circle cx="50" cy="40" r="22" fill="currentColor" />
      <path d="M8 104 C8 72 28 63 50 63 C72 63 92 72 92 104 Z" fill="currentColor" />
    </svg>
  );
}

function SectionHeading({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="font-heading text-[13px] text-primary">{eyebrow}</span>
      <h2 className="m-0 font-heading text-[20px] font-semibold">{title}</h2>
    </div>
  );
}

function Hint({ label, text }: { label: string; text: string }) {
  return (
    <div className="flex items-start gap-3 rounded-[14px] bg-ground px-3.5 py-3">
      <span className="shrink-0 rounded-lg bg-brown px-2.5 py-1 font-logo text-[13px] font-semibold text-card">
        {label}
      </span>
      <p className="m-0 text-[15px] leading-relaxed">{text}</p>
    </div>
  );
}

function Hints({ hint1, hint2 }: { hint1: string | null; hint2: string | null }) {
  return (
    <>
      {hint1 ? <Hint label="คำใบ้ 1" text={hint1} /> : null}
      {hint2 ? <Hint label="คำใบ้ 2" text={hint2} /> : null}
    </>
  );
}

function BudderCard({
  budder,
  hint1,
  hint2,
  celebrate,
  headingRef,
}: {
  budder: RevealedBudder;
  hint1: string | null;
  hint2: string | null;
  celebrate: boolean;
  headingRef: React.RefObject<HTMLSpanElement | null>;
}) {
  return (
    <section
      aria-label="ข้อมูลบัดเดอร์"
      className={`overflow-hidden rounded-card-xl border-[3px] bg-card shadow-card-deep ${CARD_BORDER[budder.faculty]} ${celebrate ? 'animate-rise' : ''}`}
    >
      <div
        className={`flex flex-col items-center gap-2 px-5 pb-4 pt-5 ${CARD_HEADER[budder.faculty]}`}
      >
        <span className="font-heading text-[13px] text-brown">เฉลยแล้ว! บัดเดอร์ของคุณคือ</span>
        {/* Focus lands here only so a keyboard or screen-reader user is not left
            on the tap button that just disappeared. It is a name, not a
            control, so it opts out of the global focus ring Safari draws. */}
        <span
          ref={headingRef}
          tabIndex={-1}
          className="font-heading text-[32px] font-semibold leading-none outline-none focus-visible:ring-0 focus-visible:ring-offset-0"
        >
          {budder.nickname}
        </span>
        <span className="text-[15px]">
          {budder.prefix === 'ไม่ระบุ' ? '' : budder.prefix}
          {budder.firstName} {budder.lastName}
        </span>
        <div className="flex flex-wrap justify-center gap-2">
          <FacultyChip faculty={budder.faculty} />
          <YearChip year={budder.year} />
        </div>
      </div>

      <div className="flex flex-col gap-3 px-5 pb-5 pt-4">
        {budder.instagram ? (
          <a
            href={instagramUrl(budder.instagram)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[50px] items-center justify-center gap-2.5 rounded-[14px] bg-primary font-heading text-[16px] font-medium text-card no-underline shadow-btn transition-transform hover:text-card active:translate-y-px"
          >
            <InstagramIcon />@{budder.instagram}
          </a>
        ) : (
          <DashedNote
            icon={<InstagramIcon crossed />}
            title="บัดเดอร์ไม่ได้ใส่ Instagram"
            detail="ใช้ชื่อ คณะ และชั้นปีด้านบนตามหาตัวได้เลย"
          />
        )}
        {hint1 || hint2 ? (
          <span className="font-heading text-[14px] text-brown">คำใบ้ที่เขาเขียนให้คุณ</span>
        ) : null}
        <Hints hint1={hint1} hint2={hint2} />
      </div>
    </section>
  );
}

/**
 * The page once the budder reveal time has passed.
 *
 * The buddy has been known since the first reveal, so it is shown as before;
 * the budder card is the new moment. Someone arriving for the first time taps
 * the mystery person, which flips to the name and is recorded, so every later
 * visit opens straight onto the named budder with no replay.
 *
 * The name is already in these props: it reached the page only because the
 * database clock passed budder_reveal_at. The tap is ceremony, not a gate.
 */
export function BudderReveal({
  buddy,
  budder,
  hint1,
  hint2,
  seen,
}: {
  buddy: RevealedBuddy;
  budder: RevealedBudder;
  hint1: string | null;
  hint2: string | null;
  seen: boolean;
}) {
  const [phase, setPhase] = useState<Phase>(seen ? 'shown' : 'ready');
  const [celebrate, setCelebrate] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const nameRef = useRef<HTMLSpanElement>(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  // The tap button disappears once the card is shown, so focus moves to the
  // name rather than being dropped on the floor.
  useEffect(() => {
    if (celebrate) nameRef.current?.focus();
  }, [celebrate]);

  function open() {
    if (phase !== 'ready') return;
    setPhase('opening');

    // Recorded in the background. If it fails, the only consequence is that
    // the reveal plays once more on the next visit, so it never blocks this one.
    void submitJson('/api/budder-seen', 'POST');

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    timer.current = setTimeout(
      () => {
        setPhase('shown');
        setCelebrate(true);
      },
      reduced ? 0 : FLIP_MS,
    );
  }

  const flipped = phase === 'opening';

  return (
    <div className="mx-auto flex w-full max-w-mobile flex-col gap-[22px] px-5 pb-10 pt-6">
      {phase === 'shown' ? (
        <h1 className="m-0 text-center font-heading text-[26px] font-semibold">ผลการจับคู่ของคุณ</h1>
      ) : (
        <div className="flex flex-col items-center gap-1 text-center">
          <span className="rounded-full bg-engineering-soft px-3.5 py-1 font-heading text-[13px] text-engineering-text">
            ถึงเวลาเฉลยแล้ว!
          </span>
          <h1 className="m-0 mt-1.5 font-heading text-[26px] font-semibold">ใครคือบัดเดอร์ของคุณ?</h1>
          <p className="m-0 text-[14px] leading-relaxed text-muted">แตะรูปปริศนาด้านล่างเพื่อเฉลย</p>
        </div>
      )}

      <section aria-label="บัดดี้ของคุณ" className="flex flex-col gap-2.5">
        <SectionHeading eyebrow="คนที่คุณดูแล" title="บัดดี้ของคุณ" />
        <BuddyCard buddy={buddy} />
      </section>

      <section aria-label="บัดเดอร์ของคุณ" className="relative flex flex-col gap-2.5">
        <SectionHeading eyebrow="คนที่ดูแลคุณ" title="บัดเดอร์ของคุณ" />

        {celebrate ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 -top-10 z-10 h-[440px] overflow-hidden"
          >
            {PIECES.map((piece) => (
              <span
                key={piece.left}
                className={`absolute top-0 rounded-sm opacity-0 animate-fall ${piece.color}`}
                style={{
                  left: piece.left,
                  width: piece.width,
                  height: piece.height,
                  animationDelay: piece.delay,
                }}
              />
            ))}
          </div>
        ) : null}

        <p role="status" className="sr-only">
          {phase === 'shown' ? `บัดเดอร์ของคุณคือ ${budder.nickname}` : ''}
        </p>

        {phase === 'shown' ? (
          <BudderCard
            budder={budder}
            hint1={hint1}
            hint2={hint2}
            celebrate={celebrate}
            headingRef={nameRef}
          />
        ) : (
          <div className="overflow-hidden rounded-card-xl border-[3px] border-primary bg-card shadow-card-deep">
            <button
              type="button"
              onClick={open}
              aria-label="แตะเพื่อเฉลยบัดเดอร์ของคุณ"
              className="flex w-full flex-col items-center gap-3 bg-ink px-[18px] py-[22px] font-sans"
            >
              <span
                className={`block h-[120px] w-[120px] [perspective:800px] ${phase === 'ready' ? 'animate-bob' : ''}`}
              >
                <span
                  className={`relative block h-full w-full transition-transform duration-[800ms] ease-[cubic-bezier(.3,.7,.2,1)] [transform-style:preserve-3d] ${flipped ? '[transform:rotateY(180deg)]' : ''}`}
                >
                  <span className="absolute inset-0 overflow-hidden rounded-full border-4 border-card bg-sky [backface-visibility:hidden]">
                    <Silhouette size={112} />
                    <span
                      className={`absolute inset-x-0 top-5 text-center font-logo text-[34px] font-bold leading-none text-science ${phase === 'ready' ? 'animate-wobble' : ''}`}
                    >
                      ?
                    </span>
                  </span>
                  <span
                    className={`absolute inset-0 flex items-center justify-center rounded-full border-4 font-heading text-[24px] font-semibold text-ink [backface-visibility:hidden] [transform:rotateY(180deg)] ${CARD_BORDER[budder.faculty]} ${CARD_HEADER[budder.faculty]}`}
                  >
                    {budder.nickname}
                  </span>
                </span>
              </span>
              <span className="font-heading text-[18px] text-card">
                {phase === 'ready' ? 'แตะเพื่อเฉลย' : 'เจอตัวแล้ว!'}
              </span>
              <span className="text-[13px] text-border-soft">ตลอดค่ายที่ผ่านมา ใครแอบดูแลคุณอยู่?</span>
            </button>
            <div className="flex flex-col gap-3 p-4">
              <Hints hint1={hint1} hint2={hint2} />
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
