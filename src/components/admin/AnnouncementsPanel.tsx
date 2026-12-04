import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ImagePlus, Mic, Send, Square, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { AnnouncementCard } from "@/components/announcements/AnnouncementCard";
import { announcementsQuery, createAnnouncement, deleteAnnouncement } from "@/lib/announcements";

export function AnnouncementsPanel() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery(announcementsQuery());
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [audio, setAudio] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);

  useEffect(() => {
    if (!recording) return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [recording]);

  const pickImage = (f: File | undefined) => {
    if (!f) return;
    setImage(f);
    setImagePreview(URL.createObjectURL(f));
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
        setAudio(blob);
        setAudioUrl(URL.createObjectURL(blob));
      };
      rec.start();
      recorder.current = rec;
      setSeconds(0);
      setRecording(true);
    } catch {
      toast.error("Microphone ki ijazat nahi mili.");
    }
  };
  const stopRecording = () => {
    recorder.current?.stop();
    setRecording(false);
  };

  const reset = () => {
    setTitle(""); setBody(""); setImage(null); setImagePreview(null); setAudio(null); setAudioUrl(null);
  };

  const post = async () => {
    setBusy(true);
    try {
      await createAnnouncement({ title, body, image, audio });
      reset();
      await qc.invalidateQueries({ queryKey: ["announcements"] });
      toast.success("Announcement post ho gayi.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Post nahi ho saki.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (a: NonNullable<typeof data>[number]) => {
    if (!confirm("Yeh announcement delete karni hai?")) return;
    setBusy(true);
    try {
      await deleteAnnouncement(a);
      await qc.invalidateQueries({ queryKey: ["announcements"] });
      toast.success("Announcement delete ho gayi.");
    } catch {
      toast.error("Delete nahi ho saki.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-6">
      <div>
        <h2 className="font-display text-3xl">Announcements</h2>
        <p className="text-sm text-muted-foreground">Readers ke liye nayi khabar — likhein, picture lagayen ya voice record karein.</p>
      </div>

      <div className="gold-frame space-y-3 rounded-2xl bg-card-grad p-5">
        <Input placeholder="Heading (optional)" value={title} maxLength={150} onChange={(e) => setTitle(e.target.value)} />
        <Textarea placeholder="Apna message likhein…" rows={4} value={body} maxLength={5000} onChange={(e) => setBody(e.target.value)} />

        {imagePreview && (
          <div className="relative">
            <img src={imagePreview} alt="Selected" className="max-h-72 w-full rounded-xl object-cover" />
            <Button size="icon" variant="glass" className="absolute right-2 top-2" aria-label="Remove picture" onClick={() => { setImage(null); setImagePreview(null); }}><X /></Button>
          </div>
        )}
        {audioUrl && (
          <div className="flex items-center gap-2 rounded-xl border border-border bg-muted/30 p-2">
            <audio controls src={audioUrl} className="min-w-0 flex-1" />
            <Button size="icon" variant="glass" aria-label="Remove voice" onClick={() => { setAudio(null); setAudioUrl(null); }}><X /></Button>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="glass" disabled={busy}>
            <label className="cursor-pointer">
              <ImagePlus /> Picture
              <input type="file" accept="image/*" className="hidden" onChange={(e) => { pickImage(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
          </Button>
          {recording ? (
            <Button variant="destructive" onClick={stopRecording}>
              <Square /> Stop ({Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")})
            </Button>
          ) : (
            <Button variant="glass" disabled={busy} onClick={() => void startRecording()}><Mic /> Voice record</Button>
          )}
          <Button className="ml-auto" disabled={busy || recording} onClick={() => void post()}>
            <Send /> {busy ? "Posting…" : "Post announcement"}
          </Button>
        </div>
      </div>

      <h3 className="font-display text-2xl">Pehli announcements</h3>
      {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
      {!isLoading && (data ?? []).length === 0 && <p className="text-sm text-muted-foreground">Abhi koi announcement nahi.</p>}
      <div className="space-y-4">
        {(data ?? []).map((a) => <AnnouncementCard key={a.id} a={a} busy={busy} onDelete={() => void remove(a)} />)}
      </div>
    </section>
  );
}
