/** Horizontal distance between two fence posts, in CSS pixels. */
const POST_SPACING = 34;

/**
 * The grass-and-fence strip that closes the login and waiting screens.
 * `height` matches the two sizes used in the designs (120 and 110).
 *
 * It spans the full window, which means the art cannot simply be scaled: a
 * 390px drawing stretched across a desktop turns the posts into slabs. So the
 * hill is stretched (a wider hill still reads as a hill) while the fence is
 * drawn in real pixels and tiled, keeping every post the size it was designed.
 */
export function GrassFooter({ height = 120 }: { height?: 110 | 120 }) {
  const top = height - 50;
  const rail = height - 28;
  const postTop = height - 36;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0"
      style={{ height }}
    >
      <svg
        viewBox={`0 0 390 ${height}`}
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
      >
        <path
          d={`M0 ${height} L0 ${top} Q90 ${top - 30} 190 ${top - 4} Q290 ${top + 22} 390 ${top - 12} L390 ${height} Z`}
          className="fill-grass"
        />
      </svg>

      <svg width="100%" height={height} className="absolute inset-0">
        <defs>
          {/* userSpaceOnUse keeps the tile at a true pixel size, so posts stay
              evenly spaced and undistorted at any window width. */}
          <pattern
            id={`fence-posts-${height}`}
            x="10"
            width={POST_SPACING}
            height={height}
            patternUnits="userSpaceOnUse"
          >
            {/* Pattern content inherits from <defs>, not from the rect that
                references it, so the post carries its own fill and stroke. */}
            <path
              d={`M0 ${height} V${postTop} l8 -8 l8 8 V${height}Z`}
              className="fill-wood stroke-wood-dark"
              strokeWidth="2"
            />
          </pattern>
        </defs>

        <g className="fill-wood stroke-wood-dark" strokeWidth="2">
          <rect x="0" y={rail} width="100%" height="8" />
          <rect x="0" y={rail + 14} width="100%" height="8" />
        </g>
        <rect
          x="0"
          y="0"
          width="100%"
          height={height}
          fill={`url(#fence-posts-${height})`}
          stroke="none"
        />
      </svg>
    </div>
  );
}

/**
 * Two drifting cloud clusters. Held to the reading column rather than
 * stretched, so they keep their drawn shape on a wide screen.
 */
export function Clouds() {
  return (
    <svg
      aria-hidden="true"
      width="390"
      height="140"
      viewBox="0 0 390 140"
      className="pointer-events-none absolute inset-x-0 top-[18px] mx-auto w-full max-w-mobile"
    >
      <g className="fill-card">
        <ellipse cx="40" cy="40" rx="34" ry="16" />
        <ellipse cx="70" cy="30" rx="26" ry="18" />
        <ellipse cx="96" cy="42" rx="24" ry="13" />
        <ellipse cx="318" cy="96" rx="30" ry="14" />
        <ellipse cx="345" cy="86" rx="24" ry="17" />
        <ellipse cx="372" cy="98" rx="24" ry="12" />
      </g>
    </svg>
  );
}

/** The soft wave that hands the sky panel over to the ground colour. */
export function SkyWave() {
  return (
    <svg
      aria-hidden="true"
      width="390"
      height="60"
      viewBox="0 0 390 60"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-x-0 -bottom-px w-full"
    >
      <path
        d="M0 60 L0 34 Q60 4 130 30 Q190 52 250 22 Q320 -6 390 30 L390 60 Z"
        className="fill-ground"
      />
    </svg>
  );
}
