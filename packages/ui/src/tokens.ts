/**
 * Charts and canvases (Recharts, the Screen page overlay) need real color
 * values at runtime, not class names. This is the ONE place that reads a
 * `--color-*` token from `theme.css` — never duplicate a hex value in
 * TypeScript elsewhere (spec §5.1). The one exception is the fixed video
 * overlay palette in `features/screen/overlayPalette.ts`, which is cited to
 * its own reference screenshot, not to this design system.
 */
export function readToken(name: string): string {
  if (typeof document === "undefined") return TOKEN_FALLBACKS[name] ?? "";
  const live = getComputedStyle(document.documentElement)
    .getPropertyValue(`--color-${name}`)
    .trim();
  return live || (TOKEN_FALLBACKS[name] ?? "");
}

/**
 * Used ONLY when `theme.css` is not loaded (unit tests under jsdom, a canvas
 * drawn before the stylesheet applies). These mirror the values in
 * `theme.css`; keeping them here — the one allowed place — means no component
 * carries its own hex fallback (spec §5.1).
 */
const TOKEN_FALLBACKS: Record<string, string> = {
  fg: "#eef5f1",
  "fg-muted": "#93a3ab",
  line: "#17202f",
  "line-strong": "#223047",
  raised: "#151e2a",
  primary: "#00e676",
  "primary-fg": "#04150c",
  warning: "#f6b34b",
  danger: "#ff5c77",
  info: "#7cc0ff",
};

/** Convenience for the handful of tokens every chart needs. */
export function readChartTokens() {
  return {
    fg: readToken("fg"),
    fgMuted: readToken("fg-muted"),
    line: readToken("line"),
    lineStrong: readToken("line-strong"),
    raised: readToken("raised"),
    primary: readToken("primary"),
    warning: readToken("warning"),
    danger: readToken("danger"),
    info: readToken("info"),
  };
}
