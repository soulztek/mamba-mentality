import { useId } from "react";
import { BLUE, WHITE, diamond, markFacets, patternLines } from "./logo";

/** The Mamba Mentality mark, drawn inline (original angular white/pale-blue "M"). */
export function Logo({
  size = 46,
  tile = true,
  className,
}: {
  size?: number;
  /** true: blue rounded tile with pattern (header). false: white/pale-blue M only (on blue hero cards). */
  tile?: boolean;
  className?: string;
}) {
  const clip = useId();
  const s = tile ? 0.62 * (512 / 320) : 512 / 320;
  const t = 256 - 256 * s;
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 512 512"
      aria-hidden="true"
      focusable="false"
    >
      {tile && (
        <>
          <defs>
            <clipPath id={clip}>
              <rect width="512" height="512" rx="112" />
            </clipPath>
          </defs>
          <g clipPath={`url(#${clip})`}>
            <rect width="512" height="512" fill={BLUE} />
            <path
              d={patternLines()}
              stroke="#fff"
              strokeOpacity="0.07"
              strokeWidth="1.5"
              fill="none"
            />
            <polygon
              points={diamond}
              fill="none"
              stroke={WHITE}
              strokeOpacity="0.3"
              strokeWidth="2"
            />
            <rect width="512" height="6" fill={WHITE} />
            <g transform={`translate(${t} ${t}) scale(${s})`}>
              {markFacets.map(([p, f], i) => (
                <polygon key={i} points={p} fill={f} />
              ))}
            </g>
          </g>
        </>
      )}
      {!tile && (
        <g transform={`translate(${t} ${t - 8}) scale(${s})`}>
          {markFacets.map(([p, f], i) => (
            <polygon key={i} points={p} fill={f} />
          ))}
        </g>
      )}
    </svg>
  );
}
