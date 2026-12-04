import { supabase } from "@/integrations/supabase/client";
import {
  getBaseNovel,
  getBaseVideo,
  getCatalogOverridesSnapshot,
  getNovel,
  slugify,
  type CatalogNovelRow,
  type CatalogVideoRow,
  type Novel,
} from "@/lib/catalog";
import { loadCatalog } from "@/lib/catalog-live";
import { COVER_BUCKET, COVER_TYPES, MAX_COVER_BYTES } from "@/lib/covers";
import { sourceOf } from "@/lib/video";

/* ---------------------------- pure helpers ---------------------------- */

/** Next part number for a novel: one more than the highest numbered part (or the part count). */
export function nextEpisodeNumber(novel: Pick<Novel, "eps"> | undefined): number {
  if (!novel || novel.eps.length === 0) return 1;
  const max = novel.eps.reduce((m, e) => Math.max(m, e.ep ?? 0), 0);
  return Math.max(max, novel.eps.length) + 1;
}

/** A slug for a new novel or category that does not clash with an existing one. */
export function uniqueSlug(name: string, taken: (slug: string) => boolean): string {
  const root = slugify(name) || "novel";
  if (!taken(root)) return root;
  for (let i = 2; i < 1000; i++) {
    const candidate = `${root}-${i}`.slice(0, 80);
    if (!taken(candidate)) return candidate;
  }
  return `${root}-${Date.now().toString(36)}`;
}

export function novelToRow(n: Novel, patch: Partial<CatalogNovelRow> = {}): CatalogNovelRow {
  return {
    slug: n.slug,
    name: n.name,
    urdu: n.urdu,
    subtitle: n.subtitle,
    author: n.author,
    cats: n.cats,
    format: n.format,
    playlist: n.playlist,
    hidden: false,
    cover_url: n.cover ?? null,
    cover_color: n.coverColor ?? null,
    shelf: n.shelf ?? null,
    ...patch,
  };
}

export type AdminNovel = Novel & { status: "live" | "hidden" | "empty" };

/** Novels for the owner area: everything on the site plus hidden novels and new series without parts. */
export function adminNovelList(live: Novel[]): AdminNovel[] {
  const out: AdminNovel[] = live.map((n) => ({ ...n, status: "live" as const }));
  const seen = new Set(live.map((n) => n.slug));
  for (const row of getCatalogOverridesSnapshot().novels) {
    if (seen.has(row.slug)) continue;
    const base = getBaseNovel(row.slug);
    out.push({
      slug: row.slug,
      name: row.name,
      urdu: row.urdu,
      subtitle: row.subtitle,
      untitled: false,
      author: row.author,
      authorSlug: row.author ? slugify(row.author) : null,
      cats: row.cats ?? [],
      format: row.format,
      playlist: row.playlist,
      duration: base?.duration ?? 0,
      views: base?.views ?? 0,
      recent: base?.recent ?? 0,
      eps: base?.eps ?? [],
      cover: row.cover_url ?? null,
      coverColor: row.cover_color ?? null,
      shelf: row.shelf ?? null,
      status: row.hidden ? "hidden" : "empty",
    });
  }
  return out;
}

export const findAdminNovel = (slug: string, live: Novel[]) =>
  adminNovelList(live).find((n) => n.slug === slug) ?? null;

/** True when a novel slug is already used anywhere (library, site, or owner rows). */
export const isNovelSlugTaken = (slug: string) =>
  Boolean(getNovel(slug) || getBaseNovel(slug) || getCatalogOverridesSnapshot().novels.some((r) => r.slug === slug));

/* ------------------------------- writes ------------------------------- */
// All writes run as the signed-in owner; database rules reject everyone else.

const now = () => new Date().toISOString();

export async function refreshCatalog() {
  await loadCatalog({ fresh: true });
}

export async function saveNovel(row: CatalogNovelRow) {
  const { error } = await supabase.from("catalog_novels").upsert({
    slug: row.slug,
    name: row.name.trim(),
    urdu: row.urdu?.trim() || null,
    subtitle: row.subtitle?.trim() || null,
    author: row.author?.trim() || null,
    cats: row.cats,
    format: row.format,
    playlist: row.playlist?.trim() || null,
    hidden: row.hidden,
    cover_url: row.cover_url?.trim() || null,
    cover_color: row.cover_color && /^#[0-9a-f]{6}$/i.test(row.cover_color) ? row.cover_color : null,
    shelf: row.shelf ?? null,
    updated_at: now(),
  });
  if (error) throw new Error(error.message);
}

export type VideoInput = {
  video_id: string;
  novel_slug: string;
  title: string;
  ep: number | null;
  season: number | null;
  source: "youtube" | "gdrive" | "terabox";
  share_url: string | null;
  thumb_url?: string | null;
  duration_sec?: number;
  views?: number;
  published_at?: string | null;
  hidden?: boolean;
};

export async function saveVideo(v: VideoInput) {
  const { error } = await supabase.from("catalog_videos").upsert({
    video_id: v.video_id,
    novel_slug: v.novel_slug,
    title: v.title.trim(),
    ep: v.ep,
    season: v.season,
    source: v.source,
    share_url: v.share_url,
    thumb_url: v.thumb_url?.trim() || null,
    duration_sec: Math.max(0, Math.round(v.duration_sec ?? 0)),
    views: Math.max(0, Math.round(v.views ?? 0)),
    published_at: v.published_at ?? null,
    hidden: v.hidden ?? false,
    updated_at: now(),
  });
  if (error) throw new Error(error.message);
}

/** Hide a part from the site (works for original library parts and owner-added parts). */
export async function hideVideo(row: CatalogVideoRow | undefined, videoId: string, novelSlug: string) {
  const base = getBaseVideo(videoId);
  await saveVideo({
    video_id: videoId,
    novel_slug: row?.novel_slug ?? base?.slug ?? novelSlug,
    title: row?.title ?? base?.ep.t ?? videoId,
    ep: row?.ep ?? base?.ep.ep ?? null,
    season: row?.season ?? base?.ep.s ?? null,
    source: row?.source ?? sourceOf(videoId),
    share_url: row?.share_url ?? null,
    thumb_url: row?.thumb_url ?? null,
    duration_sec: row?.duration_sec ?? base?.ep.d ?? 0,
    views: row?.views ?? base?.ep.v ?? 0,
    published_at: row?.published_at ?? null,
    hidden: true,
  });
}

/**
 * After a part's link was changed to a different video, take the old one off the site:
 * an original library part is hidden, an owner-added part is removed.
 */
export async function retireReplacedVideo(oldId: string, newId: string, novelSlug: string) {
  if (!oldId || oldId === newId) return;
  const row = getCatalogOverridesSnapshot().videos.find((v) => v.video_id === oldId);
  if (getBaseVideo(oldId)) await hideVideo(row, oldId, novelSlug);
  else await resetVideo(oldId);
}

/** Forget the owner's change to a part (an owner-added part disappears; an original part returns). */
export async function resetVideo(videoId: string) {
  const { error } = await supabase.from("catalog_videos").delete().eq("video_id", videoId);
  if (error) throw new Error(error.message);
}

/**
 * What deleting a whole novel does: parts the owner added are removed for good, and so is a novel
 * the owner created; a novel from the original library cannot be erased, so it is taken off the site.
 */
export function novelDeletePlan(
  slug: string,
  videoRows: Pick<CatalogVideoRow, "video_id" | "novel_slug">[],
  isBaseNovel: boolean,
  baseSlugOf: (videoId: string) => string | undefined,
): { removeVideoIds: string[]; hideNovel: boolean; removeNovelRow: boolean } {
  const removeVideoIds = videoRows
    .filter((v) => v.novel_slug === slug && baseSlugOf(v.video_id) !== slug)
    .map((v) => v.video_id);
  return { removeVideoIds, hideNovel: isBaseNovel, removeNovelRow: !isBaseNovel };
}

/** Delete one part: an owner-added part is removed for good, an original library part is taken off the site. */
export async function deleteVideo(videoId: string, novelSlug: string) {
  const row = getCatalogOverridesSnapshot().videos.find((v) => v.video_id === videoId);
  if (getBaseVideo(videoId)) await hideVideo(row, videoId, novelSlug);
  else await resetVideo(videoId);
}

/** Delete a whole novel with its parts (see novelDeletePlan). */
export async function deleteNovel(novel: Novel) {
  const plan = novelDeletePlan(
    novel.slug,
    getCatalogOverridesSnapshot().videos,
    Boolean(getBaseNovel(novel.slug)),
    (id) => getBaseVideo(id)?.slug,
  );
  if (plan.removeVideoIds.length > 0) {
    const { error } = await supabase.from("catalog_videos").delete().in("video_id", plan.removeVideoIds);
    if (error) throw new Error(error.message);
  }
  if (plan.hideNovel) await saveNovel(novelToRow(novel, { hidden: true }));
  if (plan.removeNovelRow) {
    const { error } = await supabase.from("catalog_novels").delete().eq("slug", novel.slug);
    if (error) throw new Error(error.message);
  }
}

export async function saveCategory(slug: string, name: string) {
  const { error } = await supabase
    .from("catalog_categories")
    .upsert({ slug, name: name.trim(), updated_at: now() });
  if (error) throw new Error(error.message);
}

export async function deleteCategory(slug: string) {
  const { error } = await supabase.from("catalog_categories").delete().eq("slug", slug);
  if (error) throw new Error(error.message);
}

export async function likeReview(id: string, liked: boolean) {
  const { error } = await supabase.from("reviews").update({ owner_liked: liked }).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function replyToReview(id: string, reply: string | null) {
  const text = reply?.trim() || null;
  const { error } = await supabase
    .from("reviews")
    .update({ reply: text ? text.slice(0, 1000) : null, replied_at: text ? now() : null })
    .eq("id", id);
  if (error) throw new Error(error.message);
}

/** Uploads a picture from the owner's device and returns the value to save on the novel. */
export async function uploadCover(file: File): Promise<string> {
  if (!COVER_TYPES.includes(file.type)) throw new Error("Please choose a JPG, PNG, WebP or GIF picture.");
  if (file.size > MAX_COVER_BYTES) throw new Error("The picture is larger than 5 MB.");
  const ext = file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1] ?? "jpg";
  const name = `${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(COVER_BUCKET).upload(name, file, { contentType: file.type, cacheControl: "31536000" });
  if (error) throw new Error(error.message);
  return `cover:${name}`;
}
