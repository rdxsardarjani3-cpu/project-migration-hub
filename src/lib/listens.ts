import { bumpStat } from "@/lib/community";

/** Parts already counted since this page was opened; replaying the same part is not a new listen. */
const counted = new Set<string>();

/** Pure rule: a part counts once per page load. Returns true the first time only. */
export function isNewListen(seen: Set<string>, slug: string, epId: string): boolean {
  const key = `${slug}/${epId}`;
  if (seen.has(key)) return false;
  seen.add(key);
  return true;
}

/** Counts one listen for the novel when a part starts playing on this site. */
export async function countListen(slug: string, epId: string): Promise<boolean> {
  if (!isNewListen(counted, slug, epId)) return false;
  await bumpStat(slug, "view");
  return true;
}
