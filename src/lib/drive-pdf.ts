/** Google Drive PDFs: the owner pastes a share link; we keep only the file id. */
const ID_RE = /^[A-Za-z0-9_-]{20,100}$/;

export function driveIdFromLink(input: string): string | null {
  const s = input.trim();
  const m = s.match(/\/file\/d\/([A-Za-z0-9_-]+)/) ?? s.match(/[?&]id=([A-Za-z0-9_-]+)/);
  const id = m?.[1] ?? s;
  return ID_RE.test(id) ? id : null;
}

export const drivePreviewUrl = (id: string) => `https://drive.google.com/file/d/${id}/preview`;
export const driveDownloadUrl = (id: string) => `https://drive.google.com/uc?export=download&id=${id}`;
export const DRIVE_PREFIX = "gdrive:";
