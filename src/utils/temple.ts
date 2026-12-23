import { SCHEDULE } from '../data/seed';
import type { ScheduleItem, TempleEvent } from '../types';
import { addDays, minutesOf, startOfDay, toMinutes } from './format';

export type ScheduleStatus = 'done' | 'now' | 'next' | 'later';

export function scheduleWithStatus(now: Date): (ScheduleItem & { status: ScheduleStatus })[] {
  const mins = minutesOf(now);
  let current = -1;
  SCHEDULE.forEach((it, i) => {
    if (toMinutes(it.time) <= mins) current = i;
  });
  return SCHEDULE.map((it, i) => ({
    ...it,
    status: i < current ? 'done' : i === current ? 'now' : i === current + 1 ? 'next' : 'later',
  }));
}

export function nextAarti(now: Date) {
  const mins = minutesOf(now);
  const aartis = SCHEDULE.filter((s) => s.kind === 'aarti');
  const today = aartis.find((a) => toMinutes(a.time) > mins);
  const item = today ?? aartis[0];
  const at = startOfDay(today ? now : addDays(now, 1));
  at.setMinutes(toMinutes(item.time));
  return { item, at, ms: at.getTime() - now.getTime(), tomorrow: !today };
}

/** Events come from the API already sorted by date; kept as an alias for existing imports. */
export type EventInstance = TempleEvent;

const sameDay = (a: Date, b: Date) => startOfDay(a).getTime() === startOfDay(b).getTime();
export const isToday = (e: TempleEvent, now: Date) => sameDay(e.date, now);

/** Event end as a Date — the end time on the event day, or end of that day when none is set. */
function endOf(e: TempleEvent) {
  const end = startOfDay(e.date);
  if (e.endTime) end.setMinutes(toMinutes(e.endTime));
  else end.setHours(23, 59, 59, 999);
  return end;
}

/** Events that haven't finished yet, soonest first. */
export const upcomingEvents = (events: TempleEvent[], now: Date) =>
  events.filter((e) => endOf(e).getTime() > now.getTime());
export const todaysEvents = (events: TempleEvent[], now: Date) => events.filter((e) => isToday(e, now));
export const findEvent = (events: TempleEvent[], id: string) => events.find((e) => e.id === id);
/** A rotating home banner tied to the Hindu calendar season (approximate Gregorian months). */
export function seasonalCampaign(now: Date) {
  const m = now.getMonth();
  if (m === 6 || m === 7)
    return { title: 'Shravan Maas Seva 🪔', body: 'Contribute to the temple’s annadan & shringar seva this holy month.', purpose: 'Shravan Maas Seva' };
  if (m === 9 || m === 10)
    return { title: 'Kartik Deep Daan 🪔', body: 'Light a diya for Baba Shyam this Kartik, in the month of his Janmotsav.', purpose: 'Kartik Deep Daan' };
  if (m === 1 || m === 2)
    return { title: 'Phalgun Mela Seva 🚩', body: 'Help serve water and prasad to padyatris on the way to Khatu.', purpose: 'Phalgun Mela Seva' };
  return { title: 'Annadan Seva 🍲', body: 'Help us serve prasad to every devotee who visits the mandir.', purpose: 'Annadan' };
}
