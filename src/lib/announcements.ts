import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const ANNOUNCEMENT_BUCKET = "announcements";
export const MAX_ANNOUNCEMENT_IMAGE_BYTES = 8 * 1024 * 1024;
export const MAX_ANNOUNCEMENT_AUDIO_BYTES = 15 * 1024 * 1024;

export type Announcement = {
  id: string;
  title: string | null;
  body: string;
  created_at: string;
  imageUrl: string | null;
  audioUrl: string | null;
  image_path: string | null;
  audio_path: string | null;
};

/** An announcement needs at least some text, a picture or a voice note. */
export function announcementIsEmpty(input: { title?: string; body?: string; hasImage?: boolean; hasAudio?: boolean }) {
  return !input.title?.trim() && !input.body?.trim() && !input.hasImage && !input.hasAudio;
}

export const announcementsQuery = () =>
  queryOptions({
    queryKey: ["announcements"],
    queryFn: async (): Promise<Announcement[]> => {
      const { data, error } = await supabase
        .from("announcements")
        .select("id, title, body, image_path, audio_path, created_at")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      const rows = data ?? [];
      const paths = rows.flatMap((r) => [r.image_path, r.audio_path]).filter((p): p is string => !!p);
      const urls = new Map<string, string>();
      if (paths.length) {
        const { data: signed } = await supabase.storage.from(ANNOUNCEMENT_BUCKET).createSignedUrls(paths, 60 * 60 * 6);
        for (const s of signed ?? []) if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl);
      }
      return rows.map((r) => ({
        ...r,
        imageUrl: r.image_path ? urls.get(r.image_path) ?? null : null,
        audioUrl: r.audio_path ? urls.get(r.audio_path) ?? null : null,
      }));
    },
  });

async function uploadFile(file: Blob, ext: string, type: string) {
  const name = `${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(ANNOUNCEMENT_BUCKET).upload(name, file, { contentType: type, cacheControl: "31536000" });
  if (error) throw new Error(error.message);
  return name;
}

export async function createAnnouncement(input: { title: string; body: string; image: File | null; audio: Blob | null }) {
  if (announcementIsEmpty({ ...input, hasImage: !!input.image, hasAudio: !!input.audio })) {
    throw new Error("Kuch likhein, picture lagayen ya voice record karein.");
  }
  if (input.image && !input.image.type.startsWith("image/")) throw new Error("Sirf picture file chunein.");
  if (input.image && input.image.size > MAX_ANNOUNCEMENT_IMAGE_BYTES) throw new Error("Picture 8 MB se bari hai.");
  if (input.audio && input.audio.size > MAX_ANNOUNCEMENT_AUDIO_BYTES) throw new Error("Voice note bohat lamba hai.");
  const image_path = input.image ? await uploadFile(input.image, input.image.type.split("/")[1] ?? "jpg", input.image.type) : null;
  const audioType = input.audio?.type || "audio/webm";
  const audio_path = input.audio ? await uploadFile(input.audio, audioType.includes("mp4") ? "m4a" : audioType.includes("ogg") ? "ogg" : "webm", audioType) : null;
  const { error } = await supabase.from("announcements").insert({
    title: input.title.trim() || null,
    body: input.body.trim(),
    image_path,
    audio_path,
  });
  if (error) throw new Error(error.message);
}

export async function deleteAnnouncement(a: Pick<Announcement, "id" | "image_path" | "audio_path">) {
  const { error } = await supabase.from("announcements").delete().eq("id", a.id);
  if (error) throw new Error(error.message);
  const files = [a.image_path, a.audio_path].filter((p): p is string => !!p);
  if (files.length) await supabase.storage.from(ANNOUNCEMENT_BUCKET).remove(files);
}
