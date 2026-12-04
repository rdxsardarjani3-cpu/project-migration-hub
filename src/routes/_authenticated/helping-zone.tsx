import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { KeyRound, LifeBuoy, Loader2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { findReader, setReaderPassword, type FoundReader } from "@/lib/analytics";

export const Route = createFileRoute("/_authenticated/helping-zone")({
  beforeLoad: async ({ context }) => {
    const { data } = await supabase.from("user_roles").select("role").eq("user_id", context.user.id).in("role", ["helper", "admin"]);
    if (!data || data.length === 0) throw redirect({ to: "/" });
  },
  head: () => ({
    meta: [
      { title: "Helping Zone — Novels Forever" },
      { name: "description", content: "Help readers get back into their accounts." },
      { property: "og:title", content: "Helping Zone — Novels Forever" },
      { property: "og:description", content: "Reader help tools." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: HelpingZone,
});

function HelpingZone() {
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [reader, setReader] = useState<FoundReader | null>(null);
  const [searched, setSearched] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const search = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try { setReader(await findReader(email)); setSearched(true); }
    catch { toast.error("Could not search. Please try again."); }
    finally { setBusy(false); }
  };
  const save = async () => {
    if (!reader) return;
    setBusy(true);
    try {
      const ok = await setReaderPassword(reader.email, password);
      if (ok) toast.success(`New password set. Tell the reader: ${password}`);
      else toast.error("Reader not found.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not set the password.");
    } finally { setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-xs uppercase tracking-[0.3em] text-primary/80"><LifeBuoy className="h-4 w-4" /> Helping Zone</p>
          <h1 className="mt-1 font-display text-4xl font-semibold">Reader help</h1>
          <p className="mt-1 text-sm text-muted-foreground">Signed in as {user.email}</p>
        </div>
        <Button variant="glass" onClick={() => void supabase.auth.signOut().then(() => navigate({ to: "/login", replace: true }))}>Sign out</Button>
      </div>
      <form onSubmit={search} className="mt-8 space-y-2 rounded-2xl border border-border bg-card-grad p-5">
        <Label htmlFor="hz-email">Reader's email (from WhatsApp)</Label>
        <div className="flex gap-2">
          <Input id="hz-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="reader@gmail.com" />
          <Button type="submit" variant="gold" disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Search />} Find</Button>
        </div>
      </form>
      {searched && !reader && <p className="mt-4 text-sm text-destructive">No account found with this email.</p>}
      {reader && (
        <div className="mt-4 space-y-3 rounded-2xl border border-primary/40 bg-primary/5 p-5">
          <p className="font-medium">{reader.username ?? "—"} · {reader.email}</p>
          <p className="text-xs text-muted-foreground">Joined {new Date(reader.created_at).toLocaleDateString()} · Last sign-in {reader.last_sign_in_at ? new Date(reader.last_sign_in_at).toLocaleDateString() : "never"}</p>
          <p className="text-sm text-muted-foreground">Old passwords can't be seen. Set a new one and send it to the reader on WhatsApp.</p>
          <Label htmlFor="hz-pass">New password</Label>
          <div className="flex gap-2">
            <Input id="hz-pass" value={password} onChange={(e) => setPassword(e.target.value)} minLength={6} placeholder="At least 6 characters" />
            <Button variant="gold" disabled={busy || password.length < 6} onClick={() => void save()}><KeyRound /> Set</Button>
          </div>
        </div>
      )}
    </div>
  );
}
