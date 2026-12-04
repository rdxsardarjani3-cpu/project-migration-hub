/** Owner cover pictures: uploaded files are saved as `cover:<file>`, pasted links as full https URLs. */
export const COVER_BUCKET = "novel-covers";
export const MAX_COVER_BYTES = 5 * 1024 * 1024;
export const COVER_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
export const COVER_FILE_RE = /^[A-Za-z0-9_.-]{1,200}$/;

/** Address the browser can show for a saved cover value, or null when there is none. */
export function coverSrc(value: string | null | undefined): string | null {
  const v = value?.trim();
  if (!v) return null;
  if (v.startsWith("cover:")) {
    const file = v.slice(6);
    return COVER_FILE_RE.test(file) ? `/api/public/cover/${file}` : null;
  }
  return /^https:\/\//i.test(v) ? v : null;
}

/** Problem with a pasted picture link, or null when it is fine (empty is fine too). */
export function coverLinkProblem(value: string): string | null {
  const v = value.trim();
  if (!v || v.startsWith("cover:")) return null;
  if (!/^https:\/\/\S+$/i.test(v)) return "The picture link must start with https://";
  if (v.length > 1000) return "The picture link is too long.";
  return null;
}
