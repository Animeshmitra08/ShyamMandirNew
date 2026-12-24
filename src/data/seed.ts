/**
 * Static temple content with no API behind it (branding, quotes, aarti schedule).
 * Members, events, sevas, transactions, community posts and the profile come from the API
 * (see data/remote.ts and data/posts.ts).
 */
import type { ScheduleItem } from '../types';

export const TEMPLE = {
  nameHi: 'खाटू श्याम मंदिर',
  nameEn: 'Shyam Mandir',
  jaikara: 'जय श्री श्याम',
  city: 'Korba, Chhattisgarh',
};

export const QUOTES = [
  { text: 'खाटू वाले श्याम, तेरे दर पे लाखों प्रणाम।', by: 'Shyam Aradhana' },
  { text: 'हारे का सहारा, बाबा श्याम हमारा।', by: 'Shyam Bhajan' },
  { text: 'जय जय मोरवीनंदन, जय श्री श्याम।', by: 'Jaikara' },
  { text: 'शीश के दानी, खाटू के राजा — तेरी जय हो।', by: 'Shyam Vandana' },
];

export const SCHEDULE: ScheduleItem[] = [
  { id: 'mangala', name: 'Mangala Aarti', time: '05:00', kind: 'aarti', icon: 'weather-sunset-up', note: 'The first aarti of the day, as Baba Shyam is woken.' },
  { id: 'shringar', name: 'Shringar Darshan', time: '08:30', kind: 'darshan', icon: 'flower', note: 'Darshan of the day’s shringar and floral adornment.' },
  { id: 'bhog', name: 'Bhog Offering', time: '12:30', kind: 'bhog', icon: 'pot-steam', note: 'Raj bhog is offered; prasad is distributed after.' },
  { id: 'sandhya', name: 'Sandhya Aarti', time: '19:00', kind: 'aarti', icon: 'candle', note: 'Evening aarti with bhajan and deep jyoti.' },
  { id: 'shayan', name: 'Shayan Aarti', time: '21:30', kind: 'aarti', icon: 'weather-night', note: 'Final aarti before the sanctum closes for the night.' },
];
