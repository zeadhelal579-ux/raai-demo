// Calendar-date helpers shared by the Dashboard, Predictions, Reports and Farms pages.
// Dates are `YYYY-MM-DD` in the viewer's own time zone.

export const DAY_MS = 86_400_000;

/** `YYYY-MM-DD` in the viewer's own time zone. */
export function localDateString(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function shiftDate(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return localDateString(new Date(y, m - 1, d + days));
}
