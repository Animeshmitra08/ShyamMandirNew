import { useCallback, useEffect, useSyncExternalStore } from 'react';
import type { IconName } from '../components/Icon';
import { EventsApi, MemberMaster, ServiceApi, TransactionApi } from '../Services/Api';
import type { Event as ApiEvent } from '../types/EventTypes';
import type { Member } from '../types/Login';
import type { Service } from '../types/ServiceTypes';
import type { Transaction } from '../types/TransactionTypes';
import type { Profile, Seva, TempleEvent } from '../types';
import { DAY_MS, to12h } from '../utils/format';

/* ------------------------------------------------------------------ *
 * Tiny cached resource: one fetch shared by every screen that uses it.
 * Screens call `useXxx()`; data is fetched on first use and kept until
 * `reload()` or `clearRemoteData()` (called on logout).
 * ------------------------------------------------------------------ */

type Snapshot<T> = { data: T | undefined; loading: boolean; error: string | null };

function createResource<T>(fetcher: () => Promise<T>) {
  let snap: Snapshot<T> = { data: undefined, loading: false, error: null };
  let inflight: Promise<void> | null = null;
  const listeners = new Set<() => void>();
  const emit = (next: Partial<Snapshot<T>>) => {
    snap = { ...snap, ...next };
    listeners.forEach((l) => l());
  };

  const load = (force = false): Promise<void> => {
    if (inflight) return inflight;
    if (snap.data !== undefined && !force) return Promise.resolve();
    emit({ loading: true, error: null });
    inflight = fetcher()
      .then((data) => emit({ data, loading: false }))
      .catch((e: any) => emit({ loading: false, error: errorMessage(e) }))
      .finally(() => {
        inflight = null;
      });
    return inflight;
  };

  return {
    load,
    clear: () => emit({ data: undefined, loading: false, error: null }),
    use() {
      const s = useSyncExternalStore(
        (cb) => {
          listeners.add(cb);
          return () => listeners.delete(cb);
        },
        () => snap,
        () => snap,
      );
      useEffect(() => {
        load();
      }, []);
      const reload = useCallback(() => load(true), []);
      return { ...s, reload };
    },
  };
}

function errorMessage(e: any): string {
  if (typeof e === 'string') return e;
  return e?.message ?? e?.title ?? 'Could not reach the server. Check your connection and try again.';
}

/* ---------- helpers ---------- */

const isDeleted = (status: unknown) => Number(status) === 1;

/** "18:00:00" | "18:00" | "6:00 PM" → "18:00"; anything else → "" */
export function toHHMM(t?: string): string {
  const m = t?.trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp][Mm])?/);
  if (!m) return '';
  let h = Number(m[1]);
  const ampm = m[3]?.toUpperCase();
  if (ampm === 'PM' && h < 12) h += 12;
  if (ampm === 'AM' && h === 12) h = 0;
  return `${String(h).padStart(2, '0')}:${m[2]}`;
}

/** Date-only parse — "YYYY-MM-DD" or ISO — as a local date (no UTC day shift). */
function parseLocalDate(value?: string): Date | null {
  const [datePart] = (value ?? '').split('T');
  const [y, m, d] = datePart.split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

function hashOf(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/* ---------- events ---------- */

const EVENT_STYLES: { colors: readonly [string, string]; icon: IconName }[] = [
  { colors: ['#F59A3A', '#D9531E'], icon: 'music' },
  { colors: ['#A04FD0', '#6A1B9A'], icon: 'pot-steam' },
  { colors: ['#1FA28F', '#0B6E63'], icon: 'microphone-variant' },
  { colors: ['#E9A21A', '#C2410C'], icon: 'flag-variant' },
  { colors: ['#C2410C', '#7C2D12'], icon: 'silverware-fork-knife' },
];

function mapEvent(e: ApiEvent): TempleEvent | null {
  const day = parseLocalDate(e.eventDate);
  if (!e.id || !day) return null;
  const time = toHHMM(e.startTime);
  const endTime = toHHMM(e.endTime);
  const date = new Date(day);
  if (time) {
    const [h, m] = time.split(':').map(Number);
    date.setHours(h, m, 0, 0);
  }
  const style = EVENT_STYLES[hashOf(e.id) % EVENT_STYLES.length];
  return {
    id: e.id,
    title: e.eventName || 'Temple event',
    date,
    time,
    endTime,
    location: e.venue || 'Shyam Mandir',
    description: e.description ?? '',
    organizer: e.organizer ?? '',
    contactNumber: e.contactNumber ?? '',
    image: e.image || undefined,
    category: 'Temple Event',
    ...style,
  };
}

const eventsResource = createResource(async () => {
  const rows = await EventsApi.get();
  return rows
    .filter((e) => !isDeleted(e.status))
    .map(mapEvent)
    .filter((e): e is TempleEvent => !!e)
    .sort((a, b) => a.date.getTime() - b.date.getTime());
});

export const useEvents = () => eventsResource.use();

/* ---------- sevas ---------- */

function parseJsonData(raw: unknown): Partial<Service['ServiceJsonData']> {
  if (!raw) return {};
  if (typeof raw === 'object') return raw as Partial<Service['ServiceJsonData']>;
  try {
    return JSON.parse(String(raw));
  } catch {
    return {};
  }
}

/** "09:00 - 10:00" → "09:00 AM – 10:00 AM"; falls back to the raw text. */
function timingLabel(timing?: string): string {
  if (!timing) return '';
  const times = timing.match(/\d{1,2}:\d{2}(?::\d{2})?\s*(?:[AaPp][Mm])?/g) ?? [];
  const parsed = times.map(toHHMM).filter(Boolean);
  if (parsed.length >= 2) return `${to12h(parsed[0])} – ${to12h(parsed[1])}`;
  if (parsed.length === 1) return to12h(parsed[0]);
  return timing;
}

function mapService(raw: any): Seva | null {
  // The API returns PascalCase; accept camelCase too.
  const id = raw.Id ?? raw.id;
  if (!id) return null;
  const json = parseJsonData(raw.ServiceJsonData ?? raw.serviceJsonData);
  const category = String(json.sevaCategory ?? '').toLowerCase().includes('arjit') ? 'arjita' : 'nitya';
  const name = raw.ServiceName ?? raw.serviceName ?? '';
  return {
    id: String(id),
    category,
    code: json.sevaTitle || name,
    name: name || json.sevaTitle || 'Seva',
    description: raw.ServiceDescription ?? raw.serviceDescription ?? '',
    timeLabel: timingLabel(json.timing),
    pandit: json.pandit ?? '',
    price: Number(String(json.donationAmount ?? '').replace(/[^0-9.]/g, '')) || 0,
    image: (raw.ServiceImage ?? raw.serviceImage) || undefined,
    icon: 'hand-heart',
  };
}

const sevasResource = createResource(async () => {
  const rows = await ServiceApi.getAct();
  return (rows as any[])
    .filter((s) => !isDeleted(s.Status ?? s.status))
    .map(mapService)
    .filter((s): s is Seva => !!s);
});

export const useSevas = () => sevasResource.use();

/* ---------- members ---------- */

/** Roles shown first on the Committee screen; any other role follows alphabetically. */
export const ROLE_ORDER = ['PRESIDENT', 'VICE PRESIDENT', 'SECRETARY', 'FINANCE', 'ADMIN'];
/** Regular devotee accounts — not office bearers, so not listed on the Committee screen. */
const NON_COMMITTEE_ROLES = ['USER', 'MEMBER', 'DEVOTEE'];

export const roleRank = (role: string) => {
  const i = ROLE_ORDER.indexOf(role.trim().toUpperCase());
  return i === -1 ? ROLE_ORDER.length : i;
};

export const isCommitteeMember = (m: Member) =>
  !!m.roleName?.trim() && !NON_COMMITTEE_ROLES.includes(m.roleName.trim().toUpperCase());

const membersResource = createResource(async () => {
  const rows = await MemberMaster.getAct();
  return rows.filter((m) => !isDeleted(m.status));
});

export const useMembers = () => membersResource.use();

/* ---------- transactions ---------- */

const transactionsResource = createResource(async () => {
  const rows = await TransactionApi.get();
  return rows
    .filter((t) => !isDeleted(t.status))
    .sort((a, b) => txTime(b) - txTime(a));
});

/** Transactions belonging to `member` (matched on the member GUID or the numeric member ID). */
export function useMyTransactions(member: Member | null) {
  const res = transactionsResource.use();
  const mine = (res.data ?? []).filter(
    (t) => !!member && (t.memberId === member.id || (!!member.memberID && String(t.memberId) === String(member.memberID))),
  );
  return { ...res, data: mine };
}

export const txTime = (t: Transaction) => new Date(t.transDatetime || t.createdOn).getTime() || 0;

export const annualTotal = (list: Transaction[], now = Date.now()) =>
  list.filter((t) => now - txTime(t) <= 365 * DAY_MS).reduce((sum, t) => sum + t.transAmount, 0);

/* ---------- profile ---------- */

export function toProfile(m: Member): Profile {
  return {
    id: m.id,
    name: m.fullname || m.username || 'Devotee',
    // The login response isn't normalized like list endpoints, so any field may be missing.
    username: m.username ?? '',
    role: (m.roleName || 'USER').toUpperCase(),
    mobile: m.mobileNo ?? '',
    email: m.email ?? '',
    address: m.address ?? '',
    fatherName: m.fathers ?? '',
    gender: m.gender ?? '',
    maritalStatus: m.martialStatus ?? '',
    memberSince: m.joiningDate || m.createdOn || '',
    memberId: m.memberID ? String(m.memberID) : '',
    avatar: m.images || undefined,
  };
}

/* ---------- content management ---------- */

/** Roles allowed to add events and sevas. */
const CONTENT_MANAGER_ROLES = ['ADMIN', 'PRESIDENT'];

export const canManageContent = (role?: string) =>
  !!role && CONTENT_MANAGER_ROLES.includes(role.trim().toUpperCase());

/** Re-fetch after an admin adds something, so every screen shows it. */
export const reloadEvents = () => eventsResource.load(true);
export const reloadSevas = () => sevasResource.load(true);

/* ---------- session ---------- */

/** Drop every cached API response — call on logout so the next user starts clean. */
export function clearRemoteData() {
  eventsResource.clear();
  sevasResource.clear();
  membersResource.clear();
  transactionsResource.clear();
}
