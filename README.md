# Shyam Mandir — Expo app

A temple companion app for खाटू श्याम मंदिर (Shyam Mandir), rebuilt from the screen recording on **Expo SDK 58** (React Native 0.88, React 19.3, Expo Router, TypeScript).

## Run it

```bash
npm install
npx expo start
```

Scan the QR code with **Expo Go** (latest version from the App Store / Play Store, which runs SDK 58), or press `a` / `i` for an emulator. Every native module used here ships inside Expo Go, so no custom dev build is needed.

```bash
npm run typecheck                       # tsc --noEmit
npx expo export --platform android      # production bundle check
npx eas-cli@latest build -p android --profile preview   # installable APK
```

## What's in the app

| Area | Screens & behaviour |
|---|---|
| Launch | Native splash (logo on white) → animated saffron splash with deity darshan, glow and loading dots. Tap to skip. |
| Home | Time-of-day greeting (Shubh Prabhat / Dopahar / Sandhya / Ratri), daily rotating quote (tap for the next one), live "Next Aarti" countdown, Explore grid with See more, Today's Schedule with live done / NOW / UP NEXT badges, upcoming events carousel, seasonal seva banner, community highlights. |
| Seva | Nitya and Arjita tabs, seva cards with price, timing and pandit. **Book seva** opens checkout with date picker (next 7 days) and quantity. |
| Events | Upcoming and Today tabs, event detail with RSVP ("I'll attend"), attendee count, share, and sponsor-this-event. |
| Committee | Member / role / term stats, search, term and role filters, cards grouped by term, member profile with tap-to-call, SMS, email and maps. |
| Profile | Photo picker for avatar, edit profile (validated), tenure / member-since / annual seva (computed from receipts), devotion stats, shortcuts, reset demo data. |
| Community | Feed and Gallery tabs, double-tap to like with heart burst, comments sheet with replies and comment likes, share, full-screen swipeable photo viewer, pull to refresh, Create Post (up to 4 photos from library or camera). |
| More | Gallery (filter by darshan / seva / community), My Posts (share / delete), Aarti Timings (live hh:mm:ss countdown), Donate (causes + recent), Transactions (filters, receipt sheet, share receipt), **Naam Jap** 108-bead mala counter. |

Login, your profile, committee members, events, sevas and transactions come from the backend API (`EXPO_PUBLIC_API_URL`, see `src/Services/Api.ts` and `src/data/remote.ts`). Community posts, likes, comments, RSVPs and the jap count are still saved on the device with expo-secure-store.

## Member status values

`MemberMaster.status` uses its own values. They differ from every other table (events, sevas, roles, gallery, transactions), where `1` means deleted.

| `status` | Meaning | Where it's set | Shown in the app |
|---|---|---|---|
| `0` | **Active**: approved member | Admin / President approves a request, or adds a member directly | Committee list, profiles, role counts |
| `1` | **Pending**: waiting for approval | Self-registration (`/register`), sent with `apvRemark: "pending"` | Only on **Member Requests** (Admin / President) |
| `2` | **Rejected** | Admin / President rejects a request; `apvRemark` is `"rejected"` or `"rejected: <remark>"` | Hidden everywhere |
| `3` | **Deleted** | Member removed | Hidden everywhere |

When a request is approved, `apvRemark` is set to the approver's remark, or `"approved"` if they leave it empty. The values are defined once, as `MEMBER_STATUS` in `src/data/remote.ts`; update both places together if they change. If a pending, rejected or deleted member signs in, they only see the **approval status** screen (`/approval`). It shows where their request stands and the committee's remark, re-checks the status when opened, when the app returns to the foreground, or on **Check status**, and moves them into the app as soon as they're approved. Push notifications and event reminders start only after approval.

## Improvements over the original

- Schedule badges and the next-aarti countdown are computed from the device clock instead of being static.
- Event dates are relative to today, so the demo never shows stale or empty event lists (the recording showed "No upcoming events" next to July dates in November).
- Full checkout flow for donations and sevas with receipts, instead of a bare Donate button.
- Test data in the recording ("uscwyb", "KHKCSI", "Ggcf Ghg Gjg") replaced with real seva names.
- Seasonal home banner follows the Hindu calendar: Shravan (Jul–Aug), Kartik Deep Daan (Oct–Nov), Phalgun Mela (Feb–Mar), Annadan otherwise.
- New: Naam Jap counter, comment replies and likes, double-tap like, swipeable photo viewer, camera upload, receipt sharing, profile editing, haptics throughout, animated tab indicator.
- Accessibility labels on icon-only controls, roles/states on tabs, radios and chips.

## Project structure

```
src/
  app/                 Expo Router routes (each file is a screen)
    _layout.tsx        Root stack, store hydration, toast host
    index.tsx          Animated splash
    (tabs)/            Home, Seva, Events, Committee, Profile + floating tab bar
    community.tsx  gallery.tsx  my-posts.tsx  create-post.tsx
    aarti.tsx  donate.tsx  transactions.tsx  naam-jap.tsx  edit-profile.tsx
    member/[id].tsx    event/[id].tsx
  components/          UI building blocks (headers, sheets, cards, tab bar…)
  data/seed.ts         Schedule, sevas, events, committee, sample posts
  data/images.ts       Bundled image registry ("asset:<key>")
  store/index.ts       Persisted store + all actions
  utils/               Date / currency formatting, schedule & event logic
  theme/               Colours, gradients, radii, shadows
assets/                Icons, splash, and images extracted from the recording
```

## Making it production-ready

1. **Images** — `assets/images/*` were cropped from the screen recording, so they are low resolution. Replace them with the original high-res files (same names), and replace `assets/icon.png` and the `android-icon-*` files with the original logo artwork.
2. **Data** — the committee list includes four placeholder members (Vice President, Secretary, Finance, and a 2022–24 President) to demonstrate filters; edit `src/data/seed.ts` with the real committee.
3. **Backend** — every mutation lives in `src/store/index.ts` (`addPost`, `addComment`, `addTransaction`, `toggleRsvp`, `updateProfile`…). Point those at your API and load seed data from it instead of `seed.ts`.
4. **Payments** — checkout in `src/components/DonateSheet.tsx` is simulated (`pay()`). Integrate Razorpay / Cashfree / PhonePe PG there, and record the transaction only after the gateway confirms. Gateway SDKs need a development build (`npx expo run:android`).
5. **Uploaded photos** — picked images are referenced by their local cache URI. Upload them to your storage (or copy them with `expo-file-system`) before relying on them long-term.
6. **Aarti reminders** — add `expo-notifications` and schedule local notifications from the schedule in `seed.ts`.
