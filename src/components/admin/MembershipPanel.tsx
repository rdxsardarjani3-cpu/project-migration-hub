import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, MessageCircle, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/admin/fields";
import {
  deletePlan, membersQuery, plansQuery, removeMembership, savePlan, saveSettings, settingsQuery, type Plan,
} from "@/lib/membership";
import { cn } from "@/lib/utils";

const day = (d: string | Date) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const errText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Please try again.");

export function MembershipPanel() {
  return (
    <div className="space-y-10">
      <PlansEditor />
      <SettingsEditor />
      <MembersList />
    </div>
  );
}

type Draft = { id?: string; name: string; months: string; price: string; currency: string; description: string; active: boolean };
const blank: Draft = { name: "", months: "1", price: "", currency: "PKR", description: "", active: true };

function PlansEditor() {
  const qc = useQueryClient();
  const { data: plans, isLoading } = useQuery(plansQuery());
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const edit = (p: Plan) => setDraft({ id: p.id, name: p.name, months: String(p.months), price: String(p.price), currency: p.currency, description: p.description ?? "", active: p.active });
  const save = async () => {
    if (!draft) return;
    const months = Number(draft.months), price = Number(draft.price);
    if (!draft.name.trim()) return void toast.error("Give the plan a name.");
    if (!Number.isInteger(months) || months < 1 || months > 60) return void toast.error("Months must be a whole number from 1 to 60.");
    if (!Number.isFinite(price) || price < 0) return void toast.error("Enter a valid price.");
    setBusy(true);
    try {
      await savePlan({ ...(draft.id ? { id: draft.id } : {}), name: draft.name.trim(), months, price, currency: draft.currency.trim() || "PKR", description: draft.description.trim() || null, active: draft.active, sort: months });
      toast.success("Plan saved.");
      setDraft(null);
      await qc.invalidateQueries({ queryKey: ["membership-plans"] });
    } catch (err) { toast.error(errText(err)); } finally { setBusy(false); }
  };
  const remove = async (p: Plan) => {
    if (!window.confirm(`Delete the “${p.name}” plan? Members already approved keep their time.`)) return;
    try { await deletePlan(p.id); await qc.invalidateQueries({ queryKey: ["membership-plans"] }); toast.success("Plan deleted."); } catch (err) { toast.error(errText(err)); }
  };
  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-3xl">Plans</h2>
        <Button variant="gold" size="sm" onClick={() => setDraft({ ...blank })}><Plus /> New plan</Button>
      </div>
      {draft && (
        <div className="mt-4 grid gap-3 rounded-2xl border border-border bg-card-grad p-4 sm:grid-cols-2">
          <Field label="Plan name"><Input value={draft.name} maxLength={60} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="e.g. Monthly" aria-label="Plan name" /></Field>
          <Field label="How many months"><Input type="number" min={1} max={60} value={draft.months} onChange={(e) => setDraft({ ...draft, months: e.target.value })} aria-label="Months" /></Field>
          <Field label="Price"><Input type="number" min={0} value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} placeholder="e.g. 300" aria-label="Price" /></Field>
          <Field label="Currency"><Input value={draft.currency} maxLength={8} onChange={(e) => setDraft({ ...draft, currency: e.target.value.toUpperCase() })} aria-label="Currency" /></Field>
          <Field label="Short description" className="sm:col-span-2"><Textarea value={draft.description} maxLength={300} onChange={(e) => setDraft({ ...draft, description: e.target.value })} placeholder="What members get" aria-label="Description" /></Field>
          <label className="flex items-center gap-3 text-sm"><Switch checked={draft.active} onCheckedChange={(active) => setDraft({ ...draft, active })} aria-label="Show on plans page" /> Show on the plans page</label>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button variant="glass" onClick={() => setDraft(null)}>Cancel</Button>
            <Button variant="gold" disabled={busy} onClick={() => void save()}>{busy && <Loader2 className="animate-spin" />} Save plan</Button>
          </div>
        </div>
      )}
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {isLoading && <li className="text-sm text-muted-foreground">Loading…</li>}
        {!isLoading && (plans ?? []).length === 0 && <li className="text-sm text-muted-foreground">No plans yet — add your first one.</li>}
        {(plans ?? []).map((p) => (
          <li key={p.id} className={cn("rounded-xl border p-4", p.active ? "border-border" : "border-dashed border-border opacity-60")}>
            <p className="font-display text-2xl">{p.name}</p>
            <p className="text-sm text-muted-foreground">{p.months} month{p.months > 1 ? "s" : ""} · {p.currency} {p.price.toLocaleString()}</p>
            {!p.active && <p className="text-xs text-muted-foreground">Hidden from plans page</p>}
            <div className="mt-3 flex gap-2">
              <Button size="sm" variant="glass" onClick={() => edit(p)}><Pencil /> Edit</Button>
              <Button size="sm" variant="glass" className="text-destructive hover:text-destructive" onClick={() => void remove(p)}><Trash2 /> Delete</Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function SettingsEditor() {
  const qc = useQueryClient();
  const { data } = useQuery(settingsQuery());
  const [wa, setWa] = useState("");
  const [trial, setTrial] = useState("0");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) { setWa(data.whatsapp); setTrial(String(data.trialDays)); } }, [data]);
  const save = async () => {
    const days = Number(trial);
    if (!Number.isInteger(days) || days < 0 || days > 365) return void toast.error("Trial days must be from 0 to 365.");
    if (wa.trim() && wa.replace(/\D/g, "").length < 8) return void toast.error("Enter the full WhatsApp number with country code, e.g. 923001234567.");
    setBusy(true);
    try { await saveSettings(wa, days); await qc.invalidateQueries({ queryKey: ["membership-settings"] }); toast.success("Saved."); }
    catch (err) { toast.error(errText(err)); } finally { setBusy(false); }
  };
  return (
    <section>
      <h2 className="font-display text-3xl">WhatsApp & free trial</h2>
      <div className="mt-4 grid gap-3 rounded-2xl border border-border bg-card-grad p-4 sm:grid-cols-2">
        <Field label="WhatsApp support number"><Input value={wa} onChange={(e) => setWa(e.target.value)} placeholder="923001234567" aria-label="WhatsApp number" /></Field>
        <Field label="Free trial for new readers (days, 0 = none)"><Input type="number" min={0} max={365} value={trial} onChange={(e) => setTrial(e.target.value)} aria-label="Free trial days" /></Field>
        <p className="text-xs text-muted-foreground sm:col-span-2"><MessageCircle className="mr-1 inline h-3.5 w-3.5" />Readers pay online with Safepay and their plan starts by itself. The WhatsApp number is shown on the plans page for help. The free trial starts when a reader first opens the plans page.</p>
        <div className="flex justify-end sm:col-span-2"><Button variant="gold" disabled={busy} onClick={() => void save()}>{busy && <Loader2 className="animate-spin" />} Save</Button></div>
      </div>
    </section>
  );
}

function MembersList() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery(membersQuery());
  const [q, setQ] = useState("");
  const rows = (data ?? []).filter((r) => !q || r.key.includes(q.toUpperCase()) || (r.email ?? "").toLowerCase().includes(q.toLowerCase()));
  const remove = async (id: string) => {
    if (!window.confirm("Remove this approval? The reader loses that time.")) return;
    try { await removeMembership(id); await qc.invalidateQueries({ queryKey: ["admin-members"] }); } catch (err) { toast.error(errText(err)); }
  };
  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-3xl">Readers & memberships</h2>
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search email" aria-label="Search readers" className="max-w-xs" />
      </div>
      <ul className="mt-4 space-y-2">
        {isLoading && <li className="text-sm text-muted-foreground">Loading…</li>}
        {!isLoading && rows.length === 0 && <li className="text-sm text-muted-foreground">No readers yet. A reader appears here once they open the plans page.</li>}
        {rows.map((r) => (
          <li key={r.user_id} className="rounded-xl border border-border p-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="min-w-0 flex-1 truncate text-sm">{r.email ?? "—"}</span>
              <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", r.until ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground")}>
                {r.until ? `Active until ${day(r.until)}` : "Not active"}
              </span>
            </div>
            {r.list.length > 0 && (
              <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                {r.list.map((m) => (
                  <li key={m.id} className="flex items-center gap-2">
                    <span className="flex-1">{m.plan_name} · {day(m.starts_at)} → {day(m.ends_at)}</span>
                    <button type="button" onClick={() => void remove(m.id)} className="text-destructive hover:underline">Remove</button>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
