import { useSyncExternalStore } from 'react';

/*
 * Screens whose colourful header has scrolled up under the status bar, so a white band now
 * sits behind it. Screens set their flag while scrolling; the root layout reads it to give the
 * status bar dark icons. The root layout only checks the screen on top, so it's harmless if a
 * flag stays set while another screen is open.
 *
 * Keys are route names: 'index' (Home), 'profile' (My Profile), 'member' (Member Profile).
 */

let scrolled = new Set<string>();
const listeners = new Set<() => void>();

export function setScreenScrolled(key: string, next: boolean) {
  if (scrolled.has(key) === next) return;
  scrolled = new Set(scrolled);
  if (next) scrolled.add(key);
  else scrolled.delete(key);
  listeners.forEach((l) => l());
}

export const useScreenScrolled = (key: string) =>
  useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => scrolled.has(key),
    () => false,
  );
