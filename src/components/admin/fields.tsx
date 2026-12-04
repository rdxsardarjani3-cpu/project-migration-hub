import { useMemo, useState, type ReactNode, type SelectHTMLAttributes } from "react";
import { ChevronDown, ImagePlus, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { uploadCover } from "@/lib/admin-catalog";
import { authors, catalog, categories } from "@/lib/catalog";
import { COVER_TYPES, coverLinkProblem, coverSrc } from "@/lib/covers";

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label className="text-xs uppercase tracking-wider text-muted-foreground">{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function NativeSelect({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
        className,
      )}
      {...props}
    />
  );
}

/** Toggle chips for choosing a novel's categories. */
export function CategoryPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {categories.map((c) => {
        const on = value.includes(c.slug);
        return (
          <button
            key={c.slug}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((s) => s !== c.slug) : [...value, c.slug])}
            className={cn(
              "cursor-pointer rounded-full border px-3 py-1 text-xs transition-colors",
              on ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground hover:border-primary/50",
            )}
          >
            {c.name}
          </button>
        );
      })}
    </div>
  );
}

export function StatCard({ label, value, hint }: { label: string; value: ReactNode; hint?: string | undefined }) {
  return (
    <div className="rounded-xl border border-border bg-card-grad p-4">
      <p className="text-xs uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-3xl text-primary">{value}</p>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Folded section for fields most owners never need. */
export function MoreOptions({ label = "More options (optional)", children, defaultOpen = false }: { label?: string; children: ReactNode; defaultOpen?: boolean }) {
  return (
    <Collapsible defaultOpen={defaultOpen} className="group/more rounded-xl border border-dashed border-border">
      <CollapsibleTrigger className="flex w-full items-center justify-between gap-2 px-4 py-3 text-sm font-medium text-muted-foreground transition-colors hover:text-primary">
        {label}
        <ChevronDown className="h-4 w-4 transition-transform group-data-[state=open]/more:rotate-180" />
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-4 px-4 pb-4">{children}</CollapsibleContent>
    </Collapsible>
  );
}

/** Inline notice used instead of pop-up messages inside the owner forms. */
export function Notice({ tone = "info", children }: { tone?: "info" | "error" | "ok"; children: ReactNode }) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "rounded-lg border px-3 py-2 text-sm",
        tone === "error" && "border-destructive/50 bg-destructive/10 text-destructive",
        tone === "ok" && "border-primary/40 bg-primary/10 text-primary",
        tone === "info" && "border-border bg-muted/40 text-muted-foreground",
      )}
    >
      {children}
    </div>
  );
}

/** Every writer already in the library (bundled list plus owner-added novels), A–Z, no duplicates. */
export function writerNames(): string[] {
  const seen = new Map<string, string>();
  for (const a of [...catalog.authors, ...authors]) {
    const name = a.name.trim();
    if (name && !seen.has(name.toLowerCase())) seen.set(name.toLowerCase(), name);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}

const CUSTOM = "__custom__";

/** Pick a writer from the existing list, or switch to typing a new (custom) writer name. */
export function WriterPicker({ value, onChange, className }: { value: string; onChange: (v: string) => void; className?: string }) {
  const names = useMemo(writerNames, []);
  const known = names.some((n) => n.toLowerCase() === value.trim().toLowerCase());
  const [chose, setCustom] = useState(false);
  // A name that is not in the list (typed earlier or filled from the video title) shows as a custom writer.
  const custom = chose || (value.trim() !== "" && !known);
  const selected = custom ? CUSTOM : known ? (names.find((n) => n.toLowerCase() === value.trim().toLowerCase()) ?? "") : "";
  return (
    <div className="space-y-2">
      <NativeSelect
        value={selected}
        onChange={(e) => {
          const v = e.target.value;
          if (v === CUSTOM) { setCustom(true); onChange(""); }
          else { setCustom(false); onChange(v); }
        }}
        aria-label="Select writer"
        className={className}
      >
        <option value="">— Select writer ({names.length}) —</option>
        <option value={CUSTOM}>+ Custom writer (type a new name)</option>
        {names.map((n) => <option key={n} value={n}>{n}</option>)}
      </NativeSelect>
      {custom && (
        <Input
          autoFocus
          value={value}
          maxLength={120}
          onChange={(e) => { setCustom(true); onChange(e.target.value); }}
          placeholder="Type the writer's name"
          aria-label="Custom writer name"
          className={className}
        />
      )}
    </div>
  );
}

/** Novel cover picture: upload from the device or paste a picture link. Empty = first episode's picture. */
export function CoverPicker({ value, onChange, fallback }: { value: string; onChange: (v: string) => void; fallback?: string | undefined }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A fresh upload is only public after the novel is saved, so show the local file until then.
  const [local, setLocal] = useState<{ value: string; url: string } | null>(null);
  const own = local?.value === value ? local.url : coverSrc(value);
  const shown = own ?? fallback ?? "";
  const linkValue = value.startsWith("cover:") ? "" : value;
  const linkProblem = coverLinkProblem(linkValue);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const saved = await uploadCover(file);
      setLocal({ value: saved, url: URL.createObjectURL(file) });
      onChange(saved);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not upload the picture.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded-lg border border-border bg-muted sm:w-48">
          {shown ? <img src={shown} alt="Cover picture" className="h-full w-full object-cover" /> : null}
          {!own && (
            <span className="absolute bottom-1 left-1 rounded bg-background/80 px-1.5 py-0.5 text-[10px] text-muted-foreground">
              {shown ? "From the episode" : "No picture yet"}
            </span>
          )}
          {busy && (
            <span className="absolute inset-0 flex items-center justify-center bg-background/60"><Loader2 className="h-6 w-6 animate-spin text-primary" /></span>
          )}
        </div>
        <div className="flex flex-1 flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="gold" size="sm" disabled={busy} asChild>
              <label className="cursor-pointer">
                <ImagePlus /> {own ? "Change picture" : "Upload picture"}
                <input
                  type="file"
                  accept={COVER_TYPES.join(",")}
                  className="sr-only"
                  aria-label="Upload cover picture"
                  onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }}
                />
              </label>
            </Button>
            {value && (
              <Button type="button" variant="glass" size="sm" disabled={busy} onClick={() => { setError(null); onChange(""); }}>
                <Trash2 /> Remove
              </Button>
            )}
          </div>
          <Input
            value={linkValue}
            onChange={(e) => { setError(null); onChange(e.target.value.trim()); }}
            placeholder="…or paste a picture link (https://…)"
            aria-label="Cover picture link"
          />
          <p className="text-xs text-muted-foreground">JPG, PNG or WebP, up to 5 MB. Leave empty to use the first episode's picture.</p>
          {(error ?? linkProblem) && <p className="text-xs text-destructive">{error ?? linkProblem}</p>}
        </div>
      </div>
    </div>
  );
}

const BOOK_COLORS = ["#7a1f1f", "#1f3a5f", "#1f4d3a", "#4a2b5c", "#5c3a1e", "#2b2b2b", "#8a5a12", "#0f5257"];

/** Cloth colour for a novel's book cover; empty means the site picks one. */
export function BookColorPicker({ value, onChange }: { value: string | null; onChange: (v: string | null) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={() => onChange(null)} className={`rounded-md border px-2 py-1 text-xs ${value ? "border-border" : "border-primary text-primary"}`}>Automatic</button>
      {BOOK_COLORS.map((c) => (
        <button key={c} type="button" aria-label={`Book colour ${c}`} onClick={() => onChange(c)} style={{ backgroundColor: c }}
          className={`size-8 rounded-md border-2 ${value?.toLowerCase() === c ? "border-primary ring-2 ring-primary/50" : "border-transparent"}`} />
      ))}
      <label className="flex items-center gap-1 text-xs text-muted-foreground">
        Custom
        <input type="color" aria-label="Custom book colour" value={value ?? "#7a1f1f"} onChange={(e) => onChange(e.target.value)} className="h-8 w-10 cursor-pointer rounded border border-border bg-transparent" />
      </label>
    </div>
  );
}
