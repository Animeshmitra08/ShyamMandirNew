const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const DAY_MS = 86_400_000;

export const fullDate = (d: Date) => `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
export const shortDate = (d: Date) => `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`;
export const mediumDate = (d: Date) => `${shortDate(d)} ${d.getFullYear()}`;
export const dayName = (d: Date) => DAYS[d.getDay()];
export const dayShort = (d: Date) => DAYS[d.getDay()].slice(0, 3);
export const monthShort = (d: Date) => MONTHS[d.getMonth()].slice(0, 3);

export function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
export function addDays(d: Date, n: number) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
export const dayOfYear = (d: Date) => Math.floor((startOfDay(d).getTime() - new Date(d.getFullYear(), 0, 0).getTime()) / DAY_MS);

/** Indian-style grouping: ₹1,00,000 */
export function inr(n: number, withPaise = false) {
  const fixed = withPaise ? n.toFixed(2) : Math.round(n).toString();
  const [rawInt, dec] = fixed.split('.');
  const neg = rawInt.startsWith('-');
  const int = neg ? rawInt.slice(1) : rawInt;
  const last3 = int.slice(-3);
  const rest = int.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${neg ? '-' : ''}₹${rest ? rest + ',' : ''}${last3}${dec ? '.' + dec : ''}`;
}

export function toMinutes(hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}
export const minutesOf = (d: Date) => d.getHours() * 60 + d.getMinutes();

export function to12h(hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number);
  const hr = h % 12 === 0 ? 12 : h % 12;
  return `${String(hr).padStart(2, '0')}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
}

/** "18:00", "20:30" → "06:00 PM – 08:30 PM"; tolerates missing times. */
export function timeRange(start: string, end: string) {
  if (!start) return end ? `Until ${to12h(end)}` : '';
  return end ? `${to12h(start)} – ${to12h(end)}` : to12h(start);
}

export function timeAgo(ts: number, now = Date.now()) {
  const s = (now - ts) / 1000;
  if (s < 60) return 'Just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}d ago`;
  return shortDate(new Date(ts));
}

export function tenure(fromIso: string, now = new Date()) {
  const from = new Date(fromIso);
  let months = (now.getFullYear() - from.getFullYear()) * 12 + (now.getMonth() - from.getMonth());
  if (now.getDate() < from.getDate()) months -= 1;
  if (months < 1) return `${Math.max(0, Math.floor((now.getTime() - from.getTime()) / DAY_MS))} d`;
  if (months < 12) return `${months} mo`;
  const y = Math.floor(months / 12);
  const m = months % 12;
  return m ? `${y} yr ${m} mo` : `${y} yr`;
}

export function countdown(ms: number) {
  const total = Math.max(1, Math.ceil(ms / 60000));
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h ? `in ${h}h ${m}m` : `in ${m}m`;
}

export function greeting(hour: number) {
  if (hour >= 4 && hour < 12) return { hi: 'Shubh Prabhat', en: 'Good Morning' };
  if (hour >= 12 && hour < 17) return { hi: 'Shubh Dopahar', en: 'Good Afternoon' };
  if (hour >= 17 && hour < 21) return { hi: 'Shubh Sandhya', en: 'Good Evening' };
  return { hi: 'Shubh Ratri', en: 'Good Night' };
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts.slice(0, 2).map((p) => p.charAt(0).toUpperCase()).join('') || '?';
}

export const uid = (prefix = 'id') => `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

const AVATAR_COLORS = ['#6D3FC9', '#B4540B', '#0F7B5F', '#BE185D', '#1F5FBF', '#C2410C', '#7C3AED'];
export function colorFor(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) | 0;
  return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length];
}
