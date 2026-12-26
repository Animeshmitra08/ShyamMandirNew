import { useMemo } from 'react';
import { galleryApi } from '../Services/Api';
import type { GalleryItem } from '../types/GalleryTypes';
import { galleryResource } from './remote';

/* ------------------------------------------------------------------ *
 * Temple announcements, stored as GalleryMaster rows (the API has no
 * announcements table). They are told apart from community posts by
 * `galleryJson.kind === 'announcement'`, and data/posts.ts skips them.
 *
 *   headerName  → title          description → message
 *   createdBy   → author's name  createdOn   → posted time
 *   status      → 1 when deleted (soft delete, like every other list)
 * ------------------------------------------------------------------ */

export type Announcement = {
  id: string;
  title: string;
  message: string;
  /** Pinned above the others and highlighted. */
  important: boolean;
  authorName: string;
  createdAt: number;
  /** The untouched row, so edits keep every column the app doesn't use. */
  row: GalleryItem;
};

type AnnouncementJson = { kind: 'announcement'; important: boolean; authorId: string; authorName: string };

function parseJson(raw: string): Record<string, unknown> {
  if (!raw) return {};
  try {
    const v = JSON.parse(raw);
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}

export const isAnnouncementRow = (g: GalleryItem) => parseJson(g.galleryJson).kind === 'announcement';

function toAnnouncement(g: GalleryItem): Announcement | null {
  if (!g.id) return null;
  const j = parseJson(g.galleryJson);
  if (j.kind !== 'announcement') return null;
  return {
    id: g.id,
    title: g.headerName?.trim() || 'Announcement',
    message: g.description ?? '',
    important: j.important === true,
    authorName: String(j.authorName ?? '') || g.createdBy || 'Shyam Mandir',
    createdAt: new Date(g.createdOn).getTime() || 0,
    row: g,
  };
}

/** Important ones first, then newest first. */
const byPriority = (a: Announcement, b: Announcement) => Number(b.important) - Number(a.important) || b.createdAt - a.createdAt;

export function useAnnouncements() {
  const res = galleryResource.use();
  const announcements = useMemo(
    () => (res.data ?? []).map(toAnnouncement).filter((a): a is Announcement => !!a).sort(byPriority),
    [res.data],
  );
  return { ...res, announcements };
}

/* ---------- writes (Admin / President) ---------- */

export type AnnouncementInput = { title: string; message: string; important: boolean };
type By = { id: string; name: string };

const now = () => new Date().toISOString();

export async function createAnnouncement(by: By, input: AnnouncementInput) {
  const json: AnnouncementJson = { kind: 'announcement', important: input.important, authorId: by.id, authorName: by.name };
  const stamp = now();
  await galleryApi.post({
    headerName: input.title.trim(),
    description: input.message.trim(),
    photo: '',
    galleryJson: JSON.stringify(json),
    createdBy: by.name,
    createdOn: stamp,
    updatedBy: by.name,
    updatedOn: stamp,
    status: 0,
  });
  // The API doesn't reliably return the new row's Id, so re-fetch to get it.
  await galleryResource.load(true);
}

export async function updateAnnouncement(by: By, a: Announcement, input: AnnouncementInput) {
  const row: GalleryItem = {
    ...a.row,
    headerName: input.title.trim(),
    description: input.message.trim(),
    // Keep any other keys already in galleryJson (e.g. the original author).
    galleryJson: JSON.stringify({ ...parseJson(a.row.galleryJson), kind: 'announcement', important: input.important }),
    updatedBy: by.name,
    updatedOn: now(),
  };
  await galleryApi.post(row);
  galleryResource.mutate((rows = []) => rows.map((g) => (g.id === a.id ? row : g)));
}

export async function deleteAnnouncement(by: By, a: Announcement) {
  await galleryApi.post({ ...a.row, status: 1, updatedBy: by.name, updatedOn: now() });
  galleryResource.mutate((rows = []) => rows.filter((g) => g.id !== a.id));
}
