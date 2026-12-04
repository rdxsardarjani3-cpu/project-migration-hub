import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Maximize, Minimize, Pause, Play, RotateCcw, RotateCw, SkipForward, Volume2, VolumeX } from "lucide-react";
import { thumb } from "@/lib/catalog";
import { cn } from "@/lib/utils";
import { createEmbedPlayer, YT_STATE, type YTPlayer } from "./youtube-api";

const SPEEDS = [0.75, 1, 1.25, 1.5, 2] as const;

export function clock(sec: number): string {
  const s = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${r}` : `${m}:${r}`;
}

type Props = {
  videoId: string;
  title: string;
  compact?: boolean;
  /** Called when the part finishes; the site moves on to the next part. */
  onEnded?: () => void;
  hasNext?: boolean;
  /** Called once, when the part really starts playing. */
  onStarted?: () => void;
};

/**
 * The site's own player for YouTube parts: YouTube's buttons, title, logo and suggestions are hidden
 * and covered, and every control is drawn by the site, so the episode feels like it plays here.
 */
export function SitePlayer({ videoId, title, compact = false, onEnded, hasNext = false, onStarted }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const mount = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const endedRef = useRef(onEnded);
  endedRef.current = onEnded;
  const startedRef = useRef(onStarted);
  startedRef.current = onStarted;

  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [state, setState] = useState<number>(-1);
  const [time, setTime] = useState(0);
  const [dur, setDur] = useState(0);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState<number>(1);
  const [full, setFull] = useState(false);
  const [idle, setIdle] = useState(false);
  const started = useRef(false);
  // 0 = privacy host, 1 = main YouTube host; YouTube's own controls are never shown.
  const [attempt, setAttempt] = useState(0);
  const [retryKey, setRetryKey] = useState(0);
  useEffect(() => setAttempt(0), [videoId]);
  const retry = () => {
    setAttempt(0);
    setRetryKey((key) => key + 1);
  };

  useEffect(() => {
    let cancelled = false;
    setReady(false);
    setFailed(false);
    setState(-1);
    setTime(0);
    setDur(0);
    started.current = false;
    const host = document.createElement("div");
    mount.current?.appendChild(host);
    const domain = attempt === 0 ? "https://www.youtube-nocookie.com" : "https://www.youtube.com";
    player.current = createEmbedPlayer(host, videoId, domain, {
      onReady: () => {
        if (cancelled) return;
        setReady(true);
        player.current?.playVideo();
      },
      onStateChange: (e) => {
        if (cancelled) return;
        setState(e.data);
        if (e.data === YT_STATE.PLAYING && !started.current) {
          started.current = true;
          startedRef.current?.();
        }
        if (e.data === YT_STATE.ENDED) endedRef.current?.();
      },
      onError: () => {
        if (cancelled) return;
        if (attempt === 0) setAttempt(1); else setFailed(true);
      },
    });
    return () => {
      cancelled = true;
      try { player.current?.destroy(); } catch { /* already gone */ }
      player.current = null;
      host.remove();
    };
  }, [videoId, attempt, retryKey]);

  // Progress clock.
  useEffect(() => {
    if (!ready) return;
    const t = window.setInterval(() => {
      const p = player.current;
      if (!p) return;
      try {
        setTime(p.getCurrentTime());
        const d = p.getDuration();
        if (d) setDur(d);
      } catch { /* player switching */ }
    }, 500);
    return () => window.clearInterval(t);
  }, [ready]);

  useEffect(() => {
    const f = () => setFull(document.fullscreenElement === wrap.current);
    document.addEventListener("fullscreenchange", f);
    return () => document.removeEventListener("fullscreenchange", f);
  }, []);

  // Controls fade while playing and the reader is not touching the player.
  const idleTimer = useRef<number | undefined>(undefined);
  const wake = useCallback(() => {
    setIdle(false);
    window.clearTimeout(idleTimer.current);
    idleTimer.current = window.setTimeout(() => setIdle(true), 2800);
  }, []);
  useEffect(() => () => window.clearTimeout(idleTimer.current), []);

  const playing = state === YT_STATE.PLAYING || state === YT_STATE.BUFFERING;
  const toggle = () => {
    const p = player.current;
    if (!p) return;
    if (playing) p.pauseVideo(); else p.playVideo();
    wake();
  };
  const jump = (by: number) => {
    const p = player.current;
    if (!p) return;
    const to = Math.min(Math.max(0, p.getCurrentTime() + by), dur || Infinity);
    p.seekTo(to, true);
    setTime(to);
    wake();
  };
  const seek = (to: number) => {
    player.current?.seekTo(to, true);
    setTime(to);
  };
  const toggleMute = () => {
    const p = player.current;
    if (!p) return;
    if (p.isMuted()) { p.unMute(); setMuted(false); } else { p.mute(); setMuted(true); }
  };
  const cycleSpeed = () => {
    const next = SPEEDS[(SPEEDS.indexOf(speed as (typeof SPEEDS)[number]) + 1) % SPEEDS.length] ?? 1;
    player.current?.setPlaybackRate(next);
    setSpeed(next);
  };
  const toggleFull = () => {
    const el = wrap.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void el.requestFullscreen?.().catch(() => undefined);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === " " || e.key === "k") { e.preventDefault(); toggle(); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); jump(-10); }
    else if (e.key === "ArrowRight") { e.preventDefault(); jump(10); }
    else if (e.key === "m") toggleMute();
    else if (e.key === "f") toggleFull();
  };

  // Our cover hides YouTube's own screens before start, on pause ("more videos") and at the end.
  const showCover = !started.current || state === YT_STATE.PAUSED || state === YT_STATE.ENDED || state === YT_STATE.CUED;
  const loading = !failed && (!ready || state === YT_STATE.BUFFERING || (state === -1 && !started.current));
  const pct = dur ? (time / dur) * 100 : 0;
  const btn = "grid place-items-center rounded-full text-foreground transition hover:bg-foreground/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <div
      ref={wrap}
      tabIndex={0}
      role="region"
      aria-label={`Player: ${title}`}
      onKeyDown={onKey}
      onPointerMove={wake}
      onPointerDown={wake}
      className="group/player relative h-full w-full select-none overflow-hidden bg-background outline-none"
    >
      {/* Taller than the box and shifted up, so YouTube's top title bar and bottom logo fall outside. */}
      <div ref={mount} aria-hidden className="pointer-events-none absolute inset-x-0 -top-[60px] h-[calc(100%+120px)] [&_iframe]:h-full [&_iframe]:w-full [&>div]:h-full" />

      {showCover && (
        <img src={thumb(videoId, "hq")} alt="" className="pointer-events-none absolute inset-0 h-full w-full object-cover" />
      )}
      {showCover && <div className="pointer-events-none absolute inset-0 bg-background/40" />}

      {/* Catches every tap so nothing ever opens YouTube. */}
      <button type="button" aria-label={playing ? "Pause" : "Play"} onClick={toggle} onDoubleClick={toggleFull} className="absolute inset-0 cursor-pointer" />

      {(showCover || !playing) && !loading && !failed && (
        <button type="button" aria-label="Play" onClick={toggle} className={cn("absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary text-primary-foreground shadow-xl transition hover:scale-105", compact ? "p-3" : "p-5")}>
          <Play className={cn("fill-current", compact ? "h-5 w-5" : "h-8 w-8")} />
        </button>
      )}
      {state === YT_STATE.ENDED && hasNext && !compact && (
        <p className="pointer-events-none absolute inset-x-0 top-[62%] text-center text-sm font-medium text-foreground">Next part is starting…</p>
      )}
      {loading && (
        <Loader2 className="pointer-events-none absolute left-1/2 top-1/2 h-9 w-9 -translate-x-1/2 -translate-y-1/2 animate-spin text-primary" />
      )}
      {failed && (
        <div role="alert" className="absolute inset-0 grid place-items-center bg-background/85 p-4 text-center text-sm">
          <div>
            <p>This part could not play. Check your internet connection and try again.</p>
            <button type="button" onClick={retry} className={cn(btn, "mx-auto mt-4 gap-2 bg-primary px-4 py-2 text-primary-foreground hover:bg-primary/90")}>
              <RotateCcw className="h-4 w-4" /> Try again
            </button>
          </div>
        </div>
      )}

      {/* Site controls */}
      <div
        className={cn(
          "absolute inset-x-0 bottom-0 bg-gradient-to-t from-background/95 via-background/70 to-transparent px-3 pb-2 pt-8 transition-opacity duration-300",
          playing && idle ? "opacity-0" : "opacity-100",
        )}
      >
        <input
          type="range"
          min={0}
          max={dur || 0}
          step={1}
          value={Math.min(time, dur || 0)}
          onChange={(e) => seek(Number(e.target.value))}
          aria-label="Seek"
          className="block h-1.5 w-full cursor-pointer accent-primary"
          style={{ background: `linear-gradient(to right, var(--color-primary) ${pct}%, color-mix(in oklab, var(--color-foreground) 25%, transparent) ${pct}%)` }}
        />
        <div className="mt-1.5 flex items-center gap-1 text-xs">
          <button type="button" onClick={toggle} aria-label={playing ? "Pause" : "Play"} className={cn(btn, "h-9 w-9")}>
            {playing ? <Pause className="h-5 w-5 fill-current" /> : <Play className="h-5 w-5 fill-current" />}
          </button>
          {!compact && (
            <>
              <button type="button" onClick={() => jump(-10)} aria-label="Back 10 seconds" className={cn(btn, "h-9 w-9")}><RotateCcw className="h-4 w-4" /></button>
              <button type="button" onClick={() => jump(10)} aria-label="Forward 10 seconds" className={cn(btn, "h-9 w-9")}><RotateCw className="h-4 w-4" /></button>
            </>
          )}
          <button type="button" onClick={toggleMute} aria-label={muted ? "Unmute" : "Mute"} className={cn(btn, "h-9 w-9")}>
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <span className="ml-1 tabular-nums text-foreground/90">{clock(time)} / {clock(dur)}</span>
          <span className="flex-1" />
          {hasNext && !compact && onEnded && (
            <button type="button" onClick={onEnded} aria-label="Next part" className={cn(btn, "h-9 w-9")}><SkipForward className="h-4 w-4" /></button>
          )}
          <button type="button" onClick={cycleSpeed} aria-label="Playback speed" className={cn(btn, "h-9 min-w-9 px-2 font-semibold")}>{speed}x</button>
          <button type="button" onClick={toggleFull} aria-label={full ? "Exit full screen" : "Full screen"} className={cn(btn, "h-9 w-9")}>
            {full ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}
