import { Logo } from './Logo';

/**
 * The reading column. The designs are drawn at 390px and stay comfortable up
 * to `max-w-mobile`, so text is always measured even when the page is not.
 */
const COLUMN = 'mx-auto w-full max-w-mobile';

/**
 * Every participant screen fills the window. The decorative bands — sky,
 * grass — span the whole viewport; only the text inside them is held to the
 * reading column, so a wide screen gets a full-width page rather than a
 * phone-sized ribbon floating in the middle.
 */
export function MobileShell({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-dvh w-full flex-col bg-ground">{children}</div>;
}

/** The centred reading column, for content that has no background of its own. */
export function Column({
  className = '',
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return <div className={`${COLUMN} ${className}`}>{children}</div>;
}

/**
 * A full-bleed horizontal band: `className` paints the whole viewport width,
 * while `children` stay in the reading column. `decoration` renders outside
 * that column, for scenery that should span the full band.
 */
export function Band({
  className = '',
  inner = '',
  decoration,
  children,
}: {
  className?: string;
  inner?: string;
  decoration?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className={`relative w-full ${className}`}>
      {decoration}
      <div className={`${COLUMN} ${inner}`}>{children}</div>
    </div>
  );
}

/** The sky-blue bar at the top of /register, /home and /reveal. */
export function SkyHeader({ children }: { children?: React.ReactNode }) {
  return (
    <Band
      className="bg-sky"
      inner="flex items-center justify-between gap-3 px-5 pb-[18px] pt-5"
    >
      <Logo />
      {children}
    </Band>
  );
}

export function Card({
  className = '',
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`rounded-card bg-card p-4 shadow-card ${className}`}>{children}</div>
  );
}

/** The dashed outline used for "no Instagram" and the locked second hint. */
export function DashedNote({
  icon,
  title,
  detail,
}: {
  icon: React.ReactNode;
  title: string;
  detail?: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-card border-2 border-dashed border-sketch px-3.5 py-2.5">
      <span className="shrink-0 text-muted">{icon}</span>
      <div className="flex flex-col gap-0.5">
        <span className="font-heading text-[15px]">{title}</span>
        {detail ? <span className="text-[13px] leading-relaxed text-muted">{detail}</span> : null}
      </div>
    </div>
  );
}
