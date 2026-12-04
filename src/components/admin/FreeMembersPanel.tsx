import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Gift, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/admin/fields";
import { addFreeMember, endFreeAccess, freeMembersQuery, MIN_FREE_PASSWORD, type FreeMember } from "@/lib/free-members";
import { ALLOWED_EMAIL_HINT } from "@/lib/login";

const day = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export function FreeMembersPanel() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery(freeMembersQuery());
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const result = await addFreeMember(email, password);
      if (result === "bad-email") return void toast.error(ALLOWED_EMAIL_HINT);
      if (result === "weak-password") return void toast.error(`Choose a stronger password (at least ${MIN_FREE_PASSWORD} characters).`);
      if (result === "error") return void toast.error("Could not create the account. Please try again.");
      toast.success(result === "created"
        ? "Free account created. Share the email and password with the reader."
        : "This email already had an account, so its password was not changed. Free access is now on.");
      setEmail("");
      setPassword("");
      await qc.invalidateQueries({ queryKey: ["admin-free-members"] });
    } finally { setBusy(false); }
  };

  const end = async (m: FreeMember) => {
    if (!window.confirm(`End free access for ${m.email}? They will need a plan to open paid novels.`)) return;
    try {
      await endFreeAccess(m.user_id);
      await qc.invalidateQueries({ queryKey: ["admin-free-members"] });
      toast.success("Free access ended.");
    } catch { toast.error("Could not end the free access. Please try again."); }
  };

  return (
    <div className="space-y-10">
      <section>
        <h2 className="font-display text-3xl">Free member accounts</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Create an account for someone and they can listen to every paid novel for free, until you end it.
        </p>
        <form onSubmit={(e) => void create(e)} className="mt-4 grid gap-3 rounded-2xl border border-border bg-card-grad p-4 sm:grid-cols-2">
          <Field label="Reader's email">
            <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="reader@gmail.com" autoComplete="off" aria-label="Free member email" />
          </Field>
          <Field label="Password for this reader">
            <Input type="text" required minLength={MIN_FREE_PASSWORD} value={password} onChange={(e) => setPassword(e.target.value)} placeholder={`At least ${MIN_FREE_PASSWORD} characters`} autoComplete="off" aria-label="Free member password" />
          </Field>
          <p className="text-xs text-muted-foreground sm:col-span-2">{ALLOWED_EMAIL_HINT} The reader signs in on the normal sign-in page with this email and password.</p>
          <div className="flex justify-end sm:col-span-2">
            <Button type="submit" variant="gold" disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Gift />} Create free account</Button>
          </div>
        </form>
      </section>

      <section>
        <h2 className="font-display text-3xl">Readers with free access</h2>
        <ul className="mt-4 space-y-2">
          {isLoading && <li className="text-sm text-muted-foreground">Loading…</li>}
          {!isLoading && (data ?? []).length === 0 && <li className="text-sm text-muted-foreground">No free members yet.</li>}
          {(data ?? []).map((m) => (
            <li key={m.user_id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border p-3">
              <div className="min-w-0">
                <p className="truncate text-sm">{m.email}</p>
                <p className="text-xs text-muted-foreground">Free since {day(m.created_at)}</p>
              </div>
              <Button size="sm" variant="glass" className="shrink-0 text-destructive hover:text-destructive" onClick={() => void end(m)}>End free access</Button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
