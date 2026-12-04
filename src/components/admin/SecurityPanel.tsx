import { useEffect, useState } from "react";
import { KeyRound, Lock, LockOpen } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PatternPad } from "@/components/announcements/PatternPad";
import { cn } from "@/lib/utils";
import { getLockKind, lockCodeProblem, setLock, type LockKind } from "@/lib/owner-lock";

const KINDS: { id: LockKind; label: string }[] = [
  { id: "pin", label: "PIN" },
  { id: "pattern", label: "Pattern" },
  { id: "password", label: "Password" },
];

export function SecurityPanel() {
  const [current, setCurrent] = useState<LockKind | null | undefined>(undefined);
  const [kind, setKind] = useState<LockKind>("pin");
  const [code, setCode] = useState("");
  const [confirmCode, setConfirmCode] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { void getLockKind().then(setCurrent); }, []);
  useEffect(() => { setCode(""); setConfirmCode(""); }, [kind]);

  const save = async () => {
    const problem = lockCodeProblem(kind, code);
    if (problem) { toast.error(problem); return; }
    if (code !== confirmCode) { toast.error("Dono baar same likhein / banayen."); return; }
    setBusy(true);
    try {
      await setLock(kind, code);
      setCurrent(kind); setCode(""); setConfirmCode("");
      toast.success("Lock lag gaya.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Save nahi ho saka.");
    } finally { setBusy(false); }
  };
  const remove = async () => {
    setBusy(true);
    try { await setLock(null); setCurrent(null); toast.success("Lock hata diya."); }
    catch { toast.error("Lock nahi hata saka."); }
    finally { setBusy(false); }
  };

  return (
    <section className="space-y-6">
      <div>
        <h2 className="font-display text-3xl">Security</h2>
        <p className="text-sm text-muted-foreground">
          Owner sign-in page khulne se pehle yeh lock maanga jayega, taake koi aur us page tak na pohanch sake.
        </p>
      </div>
      <div className="flex items-center gap-3 rounded-xl border border-border bg-card-grad p-4">
        {current ? <Lock className="h-5 w-5 text-primary" /> : <LockOpen className="h-5 w-5 text-muted-foreground" />}
        <p className="flex-1 text-sm">
          {current === undefined ? "Checking…" : current ? `Abhi ${KINDS.find((k) => k.id === current)?.label} lock laga hua hai.` : "Abhi koi lock nahi laga."}
        </p>
        {current && <Button size="sm" variant="glass" disabled={busy} onClick={() => void remove()}>Lock hatayen</Button>}
      </div>

      <div className="gold-frame space-y-4 rounded-2xl bg-card-grad p-5">
        <div className="flex gap-2">
          {KINDS.map((k) => (
            <button key={k.id} type="button" onClick={() => setKind(k.id)}
              className={cn("rounded-lg px-4 py-2 text-sm font-medium", kind === k.id ? "bg-gold text-primary-foreground" : "bg-muted/40 text-muted-foreground")}>
              {k.label}
            </button>
          ))}
        </div>
        {kind === "pattern" ? (
          <div className="space-y-2 text-center">
            <p className="text-sm text-muted-foreground">
              {!code ? "Naya pattern banayen" : !confirmCode ? "Wahi pattern dobara banayen" : "Pattern tayar ✓"}
            </p>
            <PatternPad onDone={(p) => (!code ? setCode(p) : setConfirmCode(p))} />
            {code && <Button size="sm" variant="glass" onClick={() => { setCode(""); setConfirmCode(""); }}>Dobara shuru karein</Button>}
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <Input type="password" inputMode={kind === "pin" ? "numeric" : undefined} placeholder={kind === "pin" ? "Naya PIN" : "Naya password"} value={code} onChange={(e) => setCode(e.target.value)} />
            <Input type="password" inputMode={kind === "pin" ? "numeric" : undefined} placeholder="Dobara likhein" value={confirmCode} onChange={(e) => setConfirmCode(e.target.value)} />
          </div>
        )}
        <Button disabled={busy} onClick={() => void save()}><KeyRound /> Lock save karein</Button>
      </div>
    </section>
  );
}
