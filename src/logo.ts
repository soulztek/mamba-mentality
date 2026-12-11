/*
 * Mamba Mentality mark: an original, angular, faceted "M" in white and pale blue
 * on deep royal blue. Everything is drawn on a 512 x 512 grid. Not derived from any brand logo.
 */
export const WHITE = "#FFFFFF";
export const WHITE_SOFT = "#EFF6FF";
export const BLUE_PALE = "#DBEAFE";
export const BLUE_LIGHT = "#BFDBFE";
/** Deep royal blue tile behind the mark. */
export const BLUE = "#1D4ED8";
/** Darker blue used for the hero cards. */
export const BLUE_DARK = "#1E3A8A";

/** Facets of the M: [points, fill]. Light facets catch the light, shaded ones fall away. */
export const markFacets: ReadonlyArray<readonly [string, string]> = [
  // left pillar: lit left half, deeper right half
  ["96,376 96,186 132,166 132,376", WHITE],
  ["132,376 132,166 176,140 176,376", WHITE_SOFT],
  // left arm of the V
  ["176,140 256,248 256,350 176,244", BLUE_PALE],
  // right arm of the V
  ["336,140 256,248 256,350 336,244", BLUE_LIGHT],
  // right pillar
  ["336,376 336,140 380,166 380,376", BLUE_PALE],
  ["380,376 380,166 416,186 416,376", BLUE_LIGHT],
  // sharp top tips of the arms
  ["176,140 256,248 336,140 296,140 256,194 216,140", WHITE_SOFT],
];
/** Sharp diamond frame that sits behind the M. */
export const diamond = "256,64 448,256 256,448 64,256";
/** Very subtle geometric line pattern (diamonds + diagonals). */
export function patternLines(): string {
  const lines: string[] = [];
  for (let i = -512; i <= 1024; i += 64) {
    lines.push(`M${i} 0 L${i + 512} 512`, `M${i} 512 L${i + 512} 0`);
  }
  return lines.join(" ");
}

export type MarkOptions = {
  /** Draw the blue rounded square + pattern behind the mark. */
  background?: boolean;
  /** Corner radius of the background (0 = full-bleed). */
  radius?: number;
  /** Fraction of the canvas the M's 320px-wide box should cover. */
  scale?: number;
  patternOpacity?: number;
};
/** Returns a complete standalone SVG string. */
export function markSvg(size = 512, o: MarkOptions = {}): string {
  const { background = true, radius = 112, scale = 0.62, patternOpacity = 0.07 } = o;
  const s = (scale * 512) / 320;
  const t = 256 - 256 * s;
  const facets = markFacets
    .map(([p, f]) => `<polygon points="${p}" fill="${f}"/>`)
    .join("");
  const bg = background
    ? `<rect width="512" height="512" rx="${radius}" fill="${BLUE}"/>` +
      `<path d="${patternLines()}" stroke="#fff" stroke-opacity="${patternOpacity}" stroke-width="1.5" fill="none"/>` +
      `<polygon points="${diamond}" fill="none" stroke="${WHITE}" stroke-opacity="0.3" stroke-width="2"/>` +
      `<rect width="512" height="6" fill="${WHITE}"/>`
    : "";
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">` +
    `<defs><clipPath id="c"><rect width="512" height="512" rx="${radius}"/></clipPath></defs>` +
    `<g clip-path="url(#c)">${bg}<g transform="translate(${t.toFixed(2)} ${t.toFixed(2)}) scale(${s.toFixed(4)})">${facets}</g></g></svg>`
  );
}
