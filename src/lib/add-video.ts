/** Rules for the owner's "Add video" steps: what must be filled before moving on or publishing. */
import { isTeraboxLink, parseVideoLink } from "@/lib/video";

export const TERABOX_GONE = "TeraBox videos can't play on the site. Please use a YouTube or Google Drive link.";

/** Problem with the pasted link, or null when the owner can continue. `driveShared` is false when Drive needs sign-in. */
export function linkProblem(link: string, driveShared: boolean | null = null): string | null {
  if (!link.trim()) return "Paste a YouTube or Google Drive video link first.";
  const parsed = parseVideoLink(link);
  if (!parsed) return isTeraboxLink(link) ? TERABOX_GONE : "This is not a YouTube or Google Drive video link.";
  if (parsed.source === "gdrive" && driveShared === false) {
    return "This Google Drive video is private. Set its sharing to “Anyone with the link”, then check again.";
  }
  return null;
}

/** Problem with a brand-new novel's details, or null. */
export function newNovelProblem(n: { name: string; cats: string[]; playlist?: string }): string | null {
  if (!n.name.trim()) return "Write the novel's name.";
  if (n.cats.length === 0) return "Choose at least one category.";
  if (n.playlist?.trim() && !playlistId(n.playlist)) return "The playlist link is not a YouTube playlist.";
  return null;
}

/** Problem with the episode itself, or null. */
export function episodeProblem(e: { title: string; ep: string; thumbUrl?: string }): string | null {
  if (!e.title.trim()) return "Write a title for this episode.";
  if (e.ep.trim() && (!Number.isFinite(Number(e.ep)) || Number(e.ep) < 0)) return "The episode number must be a number.";
  if (e.thumbUrl?.trim() && !/^https:\/\//.test(e.thumbUrl.trim())) return "The cover picture link must start with https://";
  return null;
}

/** YouTube playlist id from a playlist link or a bare id; null when it is not one. */
export function playlistId(input: string): string | null {
  const v = input.trim();
  if (!v) return null;
  const fromLink = /[?&]list=([A-Za-z0-9_-]{10,64})/.exec(v)?.[1];
  if (fromLink) return fromLink;
  return /^[A-Za-z0-9_-]{10,64}$/.test(v) ? v : null;
}
