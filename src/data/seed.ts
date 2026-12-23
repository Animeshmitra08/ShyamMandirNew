/**
 * Static temple content with no API behind it (branding, quotes, aarti schedule)
 * and the demo community posts, which stay device-local for now.
 * Members, events, sevas, transactions and the profile come from the API (see data/remote.ts).
 */
import type { Post, ScheduleItem } from '../types';
import { DAY_MS } from '../utils/format';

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

export function seedPosts(now = Date.now()): Post[] {
  return [
    { id: 'p_darshan', authorId: 'admin', authorName: 'Administrator', authorRole: 'ADMIN', createdAt: now - 3 * 3600_000, caption: 'आज के श्रृंगार दर्शन — जय श्री श्याम 🌸', images: ['asset:deity'], likes: 12, likedByMe: false, comments: [] },
    { id: 'p_shringar', authorId: 'admin', authorName: 'Administrator', authorRole: 'ADMIN', createdAt: now - 2 * DAY_MS, caption: 'श्रृंगार प्रायोजक - गोकुल कुमार साहू', images: ['asset:post1'], likes: 0, likedByMe: false, comments: [] },
    { id: 'p_hanuman', authorId: 'admin', authorName: 'Administrator', authorRole: 'ADMIN', createdAt: now - 30 * DAY_MS, caption: 'Jai hanuman gyan gun sagar 🙏', images: ['asset:post2'], likes: 4, likedByMe: false,
      comments: [
        { id: 'c1', author: 'Animesh Mitra', text: 'Jai shree ram 🙏', createdAt: now - 29 * DAY_MS, likes: 1, likedByMe: false,
          replies: [{ id: 'c1r1', author: 'Rupak Kumar', text: '🙏❤️', createdAt: now - 29 * DAY_MS + 3600_000, likes: 0, likedByMe: false, replies: [] }] },
        { id: 'c2', author: 'Amit', text: '👏', createdAt: now - 28 * DAY_MS, likes: 0, likedByMe: false, replies: [] },
      ] },
  ];
}
