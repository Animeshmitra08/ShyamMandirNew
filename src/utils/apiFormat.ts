const pad = (n: number) => String(n).padStart(2, '0');

/** Local calendar date as the API's DateTime: "YYYY-MM-DDT00:00:00" (no UTC shift). */
export const toApiDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T00:00:00`;

/** Local clock time as "HH:mm:ss" — sortable, so string comparison orders times correctly. */
export const toApiTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}:00`;

/** Readable message from whatever the API layer threw (it rethrows `error.response.data`). */
export function apiErrorMessage(e: any, fallback: string): string {
  if (typeof e === 'string' && e.trim()) return e;
  return e?.message ?? e?.title ?? fallback;
}
