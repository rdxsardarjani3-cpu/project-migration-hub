import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { addReview } from "@/lib/community";
import { useNowPlaying } from "@/lib/now-playing";
import { openLogin, useReaderName } from "@/lib/reader";

const ASK_AFTER_MS = 2 * 60_000;
const askedKey = (slug: string) => `nf:rated:${slug}`;

/** While a novel plays, asks once per novel for a star rating and short feedback. */
export function RatingPopup() {
  const np = useNowPlaying();
  const name = useReaderName();
  const qc = useQueryClient();
  const [slug, setSlug] = useState<string | null>(null);
  const [novelName, setNovelName] = useState("");
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);

  const current = np?.slug ?? null;
  useEffect(() => {
    if (!current || !np) return;
    try { if (localStorage.getItem(askedKey(current))) return; } catch { return; }
    const title = np.novelName;
    const t = window.setTimeout(() => { setSlug(current); setNovelName(title); setRating(0); setComment(""); }, ASK_AFTER_MS);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current]);

  const close = () => {
    if (slug) try { localStorage.setItem(askedKey(slug), "1"); } catch { /* ignore */ }
    setSlug(null);
  };

  const send = async () => {
    if (!slug || !rating) return;
    if (!name) { openLogin(); return; }
    setBusy(true);
    try {
      await addReview({ slug, name, rating, comment });
      await qc.invalidateQueries({ queryKey: ["novel-rating", slug] });
      await qc.invalidateQueries({ queryKey: ["reviews", slug] });
      toast.success("Shukriya! Your feedback was sent.");
      close();
    } catch {
      toast.error("Could not send. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={Boolean(slug)} onOpenChange={(o) => !o && close()}>
      <DialogContent className="bg-card-grad gold-frame sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Enjoying “{novelName}”?</DialogTitle>
          <DialogDescription>Rate this novel and tell Nadia what you think.</DialogDescription>
        </DialogHeader>
        <div className="flex justify-center gap-1" role="radiogroup" aria-label="Rating">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? "s" : ""}`} onClick={() => setRating(n)} className="p-1">
              <Star className={`size-9 ${n <= rating ? "fill-primary text-primary" : "text-muted-foreground"}`} />
            </button>
          ))}
        </div>
        <Textarea value={comment} maxLength={1000} onChange={(e) => setComment(e.target.value)} placeholder="Your feedback (optional)" aria-label="Your feedback" />
        {!name && <p className="text-xs text-muted-foreground">Please sign in to send your rating.</p>}
        <div className="flex justify-end gap-2">
          <Button variant="glass" onClick={close}>Later</Button>
          <Button disabled={!rating || busy} onClick={() => void send()}>{name ? (busy ? "Sending…" : "Send feedback") : "Sign in to send"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
