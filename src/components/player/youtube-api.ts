/** Loads YouTube's player script once, in the browser only. */
type YTPlayer = {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(s: number, allow: boolean): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  mute(): void;
  unMute(): void;
  isMuted(): boolean;
  setVolume(v: number): void;
  getVolume(): number;
  setPlaybackRate(r: number): void;
  destroy(): void;
};
export type { YTPlayer };

type YTNamespace = {
  Player: new (el: HTMLElement, opts: Record<string, unknown>) => YTPlayer;
};

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ready: Promise<YTNamespace> | null = null;

export function loadYouTubeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (ready) return ready;
  ready = new Promise((resolve, reject) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      if (window.YT) resolve(window.YT);
    };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.async = true;
    s.onerror = () => {
      ready = null;
      reject(new Error("Player could not load"));
    };
    document.head.appendChild(s);
  });
  return ready;
}

export const YT_STATE = { ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 } as const;

type EmbedEvents = { onReady(): void; onStateChange(e: { data: number }): void; onError(): void };

/**
 * Drives a plain YouTube embed (controls off) over postMessage, without YouTube's API script.
 * Works in sandboxed previews where the script player fails, and keeps YouTube's own controls hidden.
 */
export function createEmbedPlayer(host: HTMLElement, videoId: string, domain: string, ev: EmbedEvents): YTPlayer {
  const origin = window.location.origin;
  const f = document.createElement("iframe");
  const q = new URLSearchParams({
    autoplay: "1", controls: "0", disablekb: "1", fs: "0", iv_load_policy: "3", modestbranding: "1",
    rel: "0", playsinline: "1", cc_load_policy: "0", enablejsapi: "1", origin,
  });
  f.src = `${domain}/embed/${videoId}?${q.toString()}`;
  f.allow = "autoplay; encrypted-media; picture-in-picture";
  f.referrerPolicy = "strict-origin-when-cross-origin";
  f.style.border = "0";
  f.style.width = "100%";
  f.style.height = "100%";
  host.appendChild(f);

  const info = { currentTime: 0, duration: 0, playerState: -1, muted: false, volume: 100 };
  let isReady = false;
  const send = (func: string, args: unknown[] = []) =>
    f.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args, id: 1, channel: "widget" }), "*");
  const listen = () => f.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), "*");

  const onMsg = (m: MessageEvent) => {
    if (m.source !== f.contentWindow || typeof m.data !== "string") return;
    let d: { event?: string; info?: Record<string, unknown> | number };
    try { d = JSON.parse(m.data); } catch { return; }
    if (d.event === "onReady" && !isReady) { isReady = true; ev.onReady(); }
    if (d.event === "onError") ev.onError();
    if (d.event === "onStateChange" && typeof d.info === "number") { info.playerState = d.info; ev.onStateChange({ data: d.info }); }
    if (d.event === "infoDelivery" && d.info && typeof d.info === "object") {
      const i = d.info;
      if (typeof i["currentTime"] === "number") info.currentTime = i["currentTime"];
      if (typeof i["duration"] === "number") info.duration = i["duration"];
      if (typeof i["muted"] === "boolean") info.muted = i["muted"];
      if (typeof i["playerState"] === "number" && i["playerState"] !== info.playerState) {
        info.playerState = i["playerState"];
        ev.onStateChange({ data: info.playerState });
      }
      if (!isReady) { isReady = true; ev.onReady(); }
    }
  };
  window.addEventListener("message", onMsg);
  // Keep asking until the embed answers (it ignores messages sent before it has loaded).
  const ping = window.setInterval(() => { if (isReady) window.clearInterval(ping); else listen(); }, 250);
  f.addEventListener("load", listen);
  const giveUp = window.setTimeout(() => { if (!isReady) ev.onError(); }, 15000);

  return {
    playVideo: () => send("playVideo"),
    pauseVideo: () => send("pauseVideo"),
    seekTo: (s, a) => { info.currentTime = s; send("seekTo", [s, a]); },
    getCurrentTime: () => info.currentTime,
    getDuration: () => info.duration,
    getPlayerState: () => info.playerState,
    mute: () => { info.muted = true; send("mute"); },
    unMute: () => { info.muted = false; send("unMute"); },
    isMuted: () => info.muted,
    setVolume: (v) => { info.volume = v; send("setVolume", [v]); },
    getVolume: () => info.volume,
    setPlaybackRate: (r) => send("setPlaybackRate", [r]),
    destroy: () => {
      window.removeEventListener("message", onMsg);
      window.clearInterval(ping);
      window.clearTimeout(giveUp);
      f.remove();
    },
  };
}
