import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, BookOpen, Check, CheckCircle2, ExternalLink, Library, Loader2, Plus, Search, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { BookColorPicker, CategoryPicker, CoverPicker, Field, MoreOptions, Notice, WriterPicker } from "@/components/admin/fields";
import {
  emptyDraft, PartFields, persistPart, SmartLinkField, useLookup, type SeriesDraft, type VideoDraft,
} from "@/components/admin/VideoDialogs";
import { episodeProblem, linkProblem, newNovelProblem, playlistId } from "@/lib/add-video";
import { adminNovelList, isNovelSlugTaken, nextEpisodeNumber, saveNovel, uniqueSlug, type AdminNovel } from "@/lib/admin-catalog";
import { byViews, coverOf, novels, searchNovels, suggestFromTitle, thumb } from "@/lib/catalog";
import { coverLinkProblem } from "@/lib/covers";
import { driveThumbUrl, parseVideoLink } from "@/lib/video";
import { cn } from "@/lib/utils";

export type WizardMode = "new" | "existing";
export type WizardInitial = { mode?: WizardMode; video?: Partial<VideoDraft>; series?: Partial<SeriesDraft> };

const STEPS = ["Video link", "Novel", "Publish"] as const;
const BLANK: SeriesDraft = { name: "", urdu: "", author: "", subtitle: "", cats: [], format: "series", playlist: "", cover: "" };

function Stepper({ step }: { step: number }) {
  return (
    <ol className="flex items-center gap-2" aria-label="Steps">
      {STEPS.map((label, i) => (
        <li key={label} className={cn("flex items-center gap-2", i < STEPS.length - 1 && "flex-1")} aria-current={i === step ? "step" : undefined}>
          <span
            className={cn(
              "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold",
              i < step && "border-primary bg-primary text-primary-foreground",
              i === step && "border-primary text-primary",
              i > step && "border-border text-muted-foreground",
            )}
          >
            {i < step ? <Check className="h-3.5 w-3.5" /> : i + 1}
          </span>
          <span className={cn("text-xs font-semibold", i === step ? "text-foreground" : "text-muted-foreground")}>{label}</span>
          {i < STEPS.length - 1 && <span className={cn("h-px flex-1", i < step ? "bg-primary" : "bg-border")} />}
        </li>
      ))}
    </ol>
  );
}

function ChoiceCard({ active, onClick, icon, title, text }: { active: boolean; onClick: () => void; icon: React.ReactNode; title: string; text: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={cn(
        "flex items-start gap-3 rounded-xl border p-3 text-left transition-colors",
        active ? "border-primary bg-primary/10" : "border-border hover:border-primary/50",
      )}
    >
      <span className={cn("mt-0.5 rounded-lg p-2", active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>{icon}</span>
      <span>
        <span className="block text-sm font-semibold">{title}</span>
        <span className="block text-xs text-muted-foreground">{text}</span>
      </span>
    </button>
  );
}

/** Step-by-step "add a video": paste a link, choose a new or existing novel, check and publish. */
export function AddVideoWizard({
  open, onOpenChange, initial, onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  initial: WizardInitial;
  onSaved: (slug: string) => Promise<void>;
}) {
  const [step, setStep] = useState(0);
  const [mode, setMode] = useState<WizardMode>("new");
  const [series, setSeries] = useState<SeriesDraft>(BLANK);
  const [video, setVideo] = useState<VideoDraft>(emptyDraft({ ep: "1" }));
  const [query, setQuery] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ slug: string; name: string; title: string } | null>(null);
  const lookup = useLookup();

  const options = useMemo(
    () => adminNovelList(novels).sort((a, b) => a.name.localeCompare(b.name)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [open, done],
  );
  const suggestion = useMemo(() => (video.title ? suggestFromTitle(video.title, byViews) : null), [video.title]);
  const suggested = suggestion?.novelSlug ? options.find((n) => n.slug === suggestion.novelSlug) : undefined;
  const chosen = options.find((n) => n.slug === video.novelSlug);

  const setS = (p: Partial<SeriesDraft>) => { setProblem(null); setSeries((d) => ({ ...d, ...p })); };
  const setV = (p: Partial<VideoDraft>) => { setProblem(null); setVideo((d) => ({ ...d, ...p })); };

  const start = (m: WizardMode, init: WizardInitial = {}) => {
    const v = emptyDraft({ ...init.video });
    if (m === "existing" && v.novelSlug && !v.ep) v.ep = String(nextEpisodeNumber(options.find((n) => n.slug === v.novelSlug)));
    if (m === "new" && !v.ep) v.ep = "1";
    setMode(m);
    setSeries({ ...BLANK, ...init.series });
    setVideo(v);
    setStep(0);
    setQuery("");
    setProblem(null);
    setDone(null);
    lookup.reset();
  };

  useEffect(() => {
    if (open) start(initial.mode ?? "new", initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  /** Fill the novel name, writer and episode number from the video title when they are still empty. */
  const onDetails = (d: Partial<VideoDraft>) => {
    const s = d.title ? suggestFromTitle(d.title, byViews) : null;
    setVideo((v) => ({
      ...v, ...d,
      title: d.title || v.title,
      ep: s?.ep ? String(s.ep) : v.ep,
      season: s?.season ? String(s.season) : v.season,
    }));
    if (s) setSeries((cur) => ({ ...cur, name: cur.name || s.name, author: cur.author || (s.author ?? "") }));
  };

  const pickNovel = (n: AdminNovel) => {
    setV({
      novelSlug: n.slug,
      ep: suggestion?.novelSlug === n.slug && suggestion.ep ? String(suggestion.ep) : String(nextEpisodeNumber(n)),
    });
  };

  const next = () => {
    const p =
      step === 0
        ? linkProblem(video.link, lookup.driveShared(video.link))
        : mode === "new"
          ? newNovelProblem(series) ?? coverLinkProblem(series.cover)
          : video.novelSlug ? null : "Choose the novel this episode belongs to.";
    if (p) { setProblem(p); return; }
    setProblem(null);
    setStep((s) => s + 1);
  };

  const publish = async () => {
    const p = linkProblem(video.link, lookup.driveShared(video.link)) ?? episodeProblem(video);
    if (p) { setProblem(p); return; }
    setBusy(true);
    try {
      let slug = video.novelSlug;
      let name = chosen?.name ?? "";
      if (mode === "new") {
        slug = uniqueSlug(series.name, isNovelSlugTaken);
        name = series.name.trim();
        await saveNovel({
          slug, name: series.name, urdu: series.urdu, subtitle: series.subtitle, author: series.author,
          cats: series.cats, format: series.format, playlist: playlistId(series.playlist), hidden: false,
          cover_url: series.cover.trim() || null,
          cover_color: series.color ?? null,
        });
      }
      await persistPart(video, slug);
      await onSaved(slug);
      setDone({ slug, name, title: video.title.trim() });
      toast.success(mode === "new" ? `“${name}” is now on the site.` : `New episode added to “${name}”.`);
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "Could not publish. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const parsed = parseVideoLink(video.link);
  const picture = parsed ? (parsed.source === "youtube" ? thumb(parsed.id, "mq") : video.thumbUrl || driveThumbUrl(parsed.fileId)) : "";
  const list = useMemo(() => {
    const matched = (query.trim() ? searchNovels(query, options) : options) as AdminNovel[];
    const top = suggested && !query.trim() ? [suggested, ...matched.filter((n) => n.slug !== suggested.slug)] : matched;
    return top.slice(0, 40);
  }, [query, options, suggested]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card-grad gold-frame max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-3xl">{mode === "new" ? "Add a new novel" : "Add next episode"}</DialogTitle>
          <DialogDescription>
            {done ? "All done." : step === 0 ? "Step 1 — paste the video link." : step === 1 ? "Step 2 — tell us which novel it is." : "Step 3 — check the episode and publish."}
          </DialogDescription>
        </DialogHeader>

        {done ? (
          <div className="space-y-5 py-4 text-center">
            <CheckCircle2 className="mx-auto h-14 w-14 text-primary" />
            <div>
              <p className="font-display text-2xl">Published!</p>
              <p className="mt-1 text-sm text-muted-foreground">“{done.title}” is now live in <b className="text-foreground">{done.name}</b>.</p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="glass" asChild>
                <Link to="/novels/$slug" params={{ slug: done.slug }} target="_blank"><ExternalLink /> View on site</Link>
              </Button>
              <Button variant="gold" onClick={() => start("existing", { video: { novelSlug: done.slug } })}><Plus /> Add next episode</Button>
              <Button variant="ghost" onClick={() => onOpenChange(false)}>Close</Button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <Stepper step={step} />

            {step === 0 && <SmartLinkField draft={video} set={setV} lookup={lookup} onDetails={onDetails} />}

            {step === 1 && (
              <div className="space-y-5">
                <div role="radiogroup" aria-label="Where does this video go?" className="grid gap-2 sm:grid-cols-2">
                  <ChoiceCard active={mode === "new"} onClick={() => setMode("new")} icon={<Sparkles className="h-4 w-4" />} title="New novel" text="This is the first episode of a story not on the site yet." />
                  <ChoiceCard active={mode === "existing"} onClick={() => setMode("existing")} icon={<Library className="h-4 w-4" />} title="Existing novel" text="This is the next episode of a novel already on the site." />
                </div>

                {mode === "new" && suggested && (
                  <Notice>
                    This looks like an episode of <b className="text-foreground">{suggested.name}</b>, which is already on the site.{" "}
                    <button type="button" className="font-semibold text-primary underline-offset-2 hover:underline" onClick={() => { setMode("existing"); pickNovel(suggested); }}>
                      Add it there instead
                    </button>
                  </Notice>
                )}

                {mode === "new" ? (
                  <div className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label="Novel name"><Input value={series.name} maxLength={200} onChange={(e) => setS({ name: e.target.value })} aria-label="Novel name" className="h-11" /></Field>
                      <Field label="Episode number" hint="Which episode is this video? Usually 1.">
                        <Input type="number" min={0} max={10000} value={video.ep} onChange={(e) => setV({ ep: e.target.value })} aria-label="Episode number" className="h-11" />
                      </Field>
                    </div>
                    <Field label="Writer" hint="Choose from the list, or pick “Custom writer” to type a new name.">
                      <WriterPicker value={series.author} onChange={(author) => setS({ author })} className="h-11" />
                    </Field>
                    <Field label="Thumbnail (cover picture)" hint="Optional — the picture people see for this novel on the site.">
                      <CoverPicker value={series.cover} onChange={(cover) => setS({ cover })} fallback={picture || undefined} />
                    </Field>
                    <Field label="Book colour" hint="Optional — the colour of the book on the site.">
                      <BookColorPicker value={series.color ?? null} onChange={(color) => setS({ color })} />
                    </Field>
                    <Field label="Categories" hint="Pick one or more."><CategoryPicker value={series.cats} onChange={(cats) => setS({ cats })} /></Field>
                    <div className="space-y-1.5">
                      <p className="text-xs uppercase tracking-wider text-muted-foreground">Type</p>
                      <div role="radiogroup" aria-label="Type" className="grid gap-2 sm:grid-cols-2">
                        <ChoiceCard active={series.format === "series"} onClick={() => setS({ format: "series" })} icon={<Library className="h-4 w-4" />} title="Series" text="Many episodes, added one by one." />
                        <ChoiceCard active={series.format === "complete"} onClick={() => setS({ format: "complete" })} icon={<BookOpen className="h-4 w-4" />} title="Complete novel" text="The whole story in one video." />
                      </div>
                    </div>
                    <MoreOptions>
                      <Field label="Urdu name"><Input dir="rtl" className="font-urdu" value={series.urdu} maxLength={200} onChange={(e) => setS({ urdu: e.target.value })} aria-label="Urdu name" /></Field>
                      <Field label="Short line"><Input value={series.subtitle} maxLength={300} onChange={(e) => setS({ subtitle: e.target.value })} aria-label="Short line" /></Field>
                      <Field label="YouTube playlist link"><Input value={series.playlist} onChange={(e) => setS({ playlist: e.target.value })} placeholder="https://www.youtube.com/playlist?list=…" aria-label="Playlist link" /></Field>
                    </MoreOptions>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search novel or writer…" aria-label="Search novels" className="h-11 pl-9" />
                    </div>
                    <ul role="radiogroup" aria-label="Novel" className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                      {list.map((n) => {
                        const on = n.slug === video.novelSlug;
                        return (
                          <li key={n.slug}>
                            <button
                              type="button"
                              role="radio"
                              aria-checked={on}
                              onClick={() => pickNovel(n)}
                              className={cn("flex w-full items-center gap-3 rounded-lg border p-2 text-left transition-colors", on ? "border-primary bg-primary/10" : "border-border hover:border-primary/50")}
                            >
                              <img src={coverOf(n)} alt="" loading="lazy" className="h-10 w-16 shrink-0 rounded object-cover" />
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-medium">{n.name}</span>
                                <span className="block truncate text-xs text-muted-foreground">
                                  {n.author ?? "Unknown writer"} · {n.eps.length} episodes{n === suggested ? " · suggested" : ""}
                                </span>
                              </span>
                              {on && <CheckCircle2 className="h-5 w-5 shrink-0 text-primary" />}
                            </button>
                          </li>
                        );
                      })}
                      {list.length === 0 && <li className="p-2 text-sm text-muted-foreground">No novel matches. Choose “New novel” above instead.</li>}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5">
                <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-3">
                  {picture && <img src={picture} alt="" className="h-16 w-28 shrink-0 rounded-lg object-cover" />}
                  <div className="min-w-0">
                    <p className="text-xs uppercase tracking-wider text-muted-foreground">{mode === "new" ? "New novel" : "Adding to"}</p>
                    <p className="truncate font-display text-xl">{mode === "new" ? series.name : chosen?.name}</p>
                    <p className="text-xs text-muted-foreground">{parsed?.source === "gdrive" ? "Google Drive video" : "YouTube video"}{video.ep ? ` · Episode ${video.ep}` : ""}</p>
                  </div>
                </div>
                <PartFields draft={video} set={setV} />
              </div>
            )}

            {problem && <Notice tone="error">{problem}</Notice>}

            <div className="flex items-center justify-between gap-2 border-t border-border pt-4">
              {step > 0 ? (
                <Button variant="ghost" onClick={() => { setProblem(null); setStep((s) => s - 1); }}><ArrowLeft /> Back</Button>
              ) : (
                <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
              )}
              {step < 2 ? (
                <Button variant="gold" onClick={next}>Next <ArrowRight /></Button>
              ) : (
                <Button variant="gold" disabled={busy} onClick={() => void publish()}>{busy ? <Loader2 className="animate-spin" /> : <Check />} Publish to site</Button>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
