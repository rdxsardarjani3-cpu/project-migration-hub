import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { openLogin, useReaderName } from "@/lib/reader";
import { MAX_REQUEST_CHARS, sendRequest } from "@/lib/requests";

export function RequestForm({ onSent }: { onSent?: () => void }) {
  const name = useReaderName();
  const qc = useQueryClient();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name) { openLogin(); return; }
    if (!message.trim()) { toast.error("Please write your request."); return; }
    setBusy(true);
    try {
      await sendRequest(name, message);
      setMessage("");
      toast.success("Your request was sent!");
      await qc.invalidateQueries({ queryKey: ["reader-requests"] });
      onSent?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not send your request.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <p className="text-sm text-muted-foreground">
        {name ? `Requesting as ${name}` : "Sign in with your email to send a request."} Want a new novel, a missing episode or anything else? Write it here.
      </p>
      <Textarea value={message} maxLength={MAX_REQUEST_CHARS} rows={3} onChange={(e) => setMessage(e.target.value)} placeholder="e.g. Please upload the novel …" aria-label="Your request" />
      <Button type="submit" variant="gold" disabled={busy}>
        <Send /> {name ? (busy ? "Sending…" : "Send request") : "Sign in to request"}
      </Button>
    </form>
  );
}
