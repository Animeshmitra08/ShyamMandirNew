import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';
import type { JapState } from '../types';
import { dayKey } from '../utils/format';

/**
 * A tiny persisted store for device-local data, built on useSyncExternalStore.
 * Server data (profile, members, events, sevas, transactions, community posts) lives in
 * `data/remote.ts` and `data/posts.ts`; this store only keeps RSVPs and the jap counter.
 * Selectors must return existing references (slices of state), not new objects.
 */
export type State = {
  version: 1;
  rsvps: string[];
  jap: JapState;
};

// SecureStore keys may only contain alphanumerics, ".", "-" and "_"
const KEY = 'shyam-mandir.state.v1';

function initialState(): State {
  return {
    version: 1,
    rsvps: [],
    jap: { total: 0, today: 0, day: dayKey(), current: 0 },
  };
}

let state: State = initialState();
const listeners = new Set<() => void>();
let saveTimer: ReturnType<typeof setTimeout> | undefined;

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function set(updater: (s: State) => State) {
  state = updater(state);
  listeners.forEach((l) => l());
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    SecureStore.setItemAsync(KEY, JSON.stringify(state)).catch(() => {});
  }, 250);
}

export const getState = () => state;

export function useStore<T>(selector: (s: State) => T): T {
  return useSyncExternalStore(subscribe, () => selector(state), () => selector(state));
}

export async function hydrate() {
  try {
    const raw = await SecureStore.getItemAsync(KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<State>;
      if (saved.version === 1) {
        const base = initialState();
        // Pick known keys only — older saves also carried profile/transactions/posts (posts now come from the API).
        state = {
          version: 1,
          rsvps: saved.rsvps ?? base.rsvps,
          jap: saved.jap ?? base.jap,
        };
      }
    }
  } catch {
    // Corrupt or unavailable storage: start fresh.
  }
}

/* ---------- events ---------- */
export function toggleRsvp(eventId: string) {
  set((s) => ({ ...s, rsvps: s.rsvps.includes(eventId) ? s.rsvps.filter((r) => r !== eventId) : [...s.rsvps, eventId] }));
}

/* ---------- naam jap ---------- */
export const MALA = 108;

export function japTap() {
  let completedMala = false;
  set((s) => {
    const today = s.jap.day === dayKey() ? s.jap.today : 0;
    const current = s.jap.current + 1 >= MALA ? 0 : s.jap.current + 1;
    completedMala = current === 0;
    return { ...s, jap: { total: s.jap.total + 1, today: today + 1, day: dayKey(), current } };
  });
  return completedMala;
}

export function japResetMala() {
  set((s) => ({ ...s, jap: { ...s.jap, current: 0 } }));
}
