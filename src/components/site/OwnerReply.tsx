import { useState } from "react";
import { Loader2, MessageSquareReply, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

type Props = {
  reply: string | null;
  label: string;
  onSave: (text: string | null) => Promise<void>;
  onDelete?: (() => Promise<void>) | undefined;
  deleteLabel?: string;
};

/** Owner-only controls shown under a review or request on public pages. */
export function OwnerReply({ reply, label, onSave, onDelete, deleteLabel = "Delete" }: Props) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(reply ?? "");
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<void>, ok: string) => {
    setBusy(true);
    try {
      await fn();
      toast.success(ok);
      setOpen(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant="glass" onClick={() => { setText(reply ?? ""); setOpen(true); }}>
          <MessageSquareReply /> {reply ? "Edit reply" : label}
        </Button>
        {reply && (
          <Button size="sm" variant="glass" disabled={busy} onClick={() => void run(() => onSave(null), "Reply removed.")}>
            Remove reply
          </Button>
        )}
        {onDelete && (
          <Button size="sm" variant="glass" disabled={busy} onClick={() => { if (window.confirm(`${deleteLabel}?`)) void run(onDelete, "Deleted."); }}>
            <Trash2 /> {deleteLabel}
          </Button>
        )}
      </div>
    );
  }

  return (
    <form
      className="mt-3 space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) void run(() => onSave(text), "Reply posted.");
      }}
    >
      <Textarea value={text} maxLength={1000} onChange={(e) => setText(e.target.value)} placeholder="Write your reply…" aria-label="Owner reply" />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" type="submit" variant="gold" disabled={busy || !text.trim()}>
          {busy ? <Loader2 className="animate-spin" /> : <MessageSquareReply />} Post reply
        </Button>
        <Button size="sm" type="button" variant="glass" onClick={() => setOpen(false)}>Cancel</Button>
      </div>
    </form>
  );
}
