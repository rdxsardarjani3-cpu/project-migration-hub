import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Upload, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { uploadCover } from "@/lib/admin-catalog";
import { saveOwnerPhoto, useOwnerPhoto } from "@/lib/site-settings";

/** Lets the owner replace Nadia Nawaz's picture shown on the home and profile pages. */
export function ProfilePanel() {
  const photo = useOwnerPhoto();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const apply = async (fn: () => Promise<void>, ok: string) => {
    setBusy(true);
    try { await fn(); await qc.invalidateQueries({ queryKey: ["site-settings"] }); toast.success(ok); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Something went wrong."); }
    finally { setBusy(false); }
  };
  return (
    <section className="space-y-4">
      <h2 className="font-display text-2xl">Profile picture</h2>
      <p className="text-sm text-muted-foreground">This picture of Nadia Nawaz shows on the home page and the Nadia Nawaz page.</p>
      <img src={photo} alt="Current profile" className="size-40 rounded-full object-cover ring-2 ring-primary/60" />
      <div className="flex flex-wrap gap-2">
        <Button asChild disabled={busy}>
          <label className="cursor-pointer">
            <Upload /> {busy ? "Saving…" : "Upload new picture"}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={busy}
              onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void apply(async () => saveOwnerPhoto(await uploadCover(f)), "Profile picture updated."); }} />
          </label>
        </Button>
        <Button variant="glass" disabled={busy} onClick={() => void apply(() => saveOwnerPhoto(null), "Back to the original picture.")}><RotateCcw /> Use original</Button>
      </div>
    </section>
  );
}
