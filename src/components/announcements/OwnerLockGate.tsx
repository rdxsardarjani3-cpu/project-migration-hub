import { useState } from "react";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PatternPad } from "./PatternPad";
import { checkLock, type LockKind } from "@/lib/owner-lock";

export function OwnerLockGate({ kind, onUnlock }: { kind: LockKind; onUnlock: () => void }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const tryCode = async (value: string) => {
    setBusy(true); setError(null);
    try {
      if (await checkLock(value)) onUnlock();
      else { setError("Galat — dobara koshish karein."); setCode(""); }
    } catch (e) { setError(e instanceof Error ? e.message : "Error"); }
    finally { setBusy(false); }
  };
  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-20">
      <div className="gold-frame rounded-lg bg-card-grad p-8 text-center">
        <Lock className="mx-auto h-8 w-8 text-primary" />
        <h1 className="mt-3 font-display text-3xl font-semibold">Locked</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {kind === "pattern" ? "Pattern banayen" : kind === "pin" ? "PIN likhein" : "Password likhein"}
        </p>
        {kind === "pattern" ? (
          <PatternPad className="mt-6" onDone={(p) => void tryCode(p)} />
        ) : (
          <form className="mt-6 space-y-3" onSubmit={(e) => { e.preventDefault(); void tryCode(code); }}>
            <Input autoFocus type="password" aria-label="Unlock code" inputMode={kind === "pin" ? "numeric" : undefined} value={code} onChange={(e) => setCode(e.target.value)} />
            <Button type="submit" className="w-full" disabled={busy || !code}>{busy ? "Checking…" : "Unlock"}</Button>
          </form>
        )}
        {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
      </div>
    </div>
  );
}
