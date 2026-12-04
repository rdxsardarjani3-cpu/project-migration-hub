import { useEffect, useState } from "react";
import { installPlatform, promptInstallation, type InstallPromptEvent, type InstallPlatform } from "@/lib/install";

/**
 * The only place that registers the offline service worker.
 * It never registers in development, inside the editor preview, or with ?sw=off.
 */
const PROJECT_ID = "a10325f7-4b15-46e6-b27f-4514116b5d62";
const PREVIEW_LABEL = /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/;
const LOVABLE_HOSTS = [".lovable.app", ".gpt-eng.com", ".gptengineer.run"];

function isRefusedContext(): boolean {
  if (!import.meta.env.PROD) return true;
  try {
    if (window.self !== window.top) return true;
  } catch {
    return true;
  }
  const host = window.location.hostname.toLowerCase();
  const label = host.split(".")[0] ?? "";
  if (LOVABLE_HOSTS.some((d) => host.endsWith(d)) && PREVIEW_LABEL.test(label)) return true;
  if (LOVABLE_HOSTS.some((d) => host === `project--${PROJECT_ID}-dev${d}`)) return true;
  for (const d of ["lovableproject.com", "lovableproject-dev.com", "beta.lovable.dev"]) {
    if (host === d || host.endsWith(`.${d}`)) return true;
  }
  if (new URLSearchParams(window.location.search).get("sw") === "off") return true;
  return false;
}

async function unregisterAppWorker() {
  const regs = await navigator.serviceWorker.getRegistrations();
  await Promise.allSettled(
    regs
      .filter((r) => {
        const url = r.active?.scriptURL ?? r.waiting?.scriptURL ?? r.installing?.scriptURL;
        return url ? new URL(url).pathname === "/sw.js" : false;
      })
      .map((r) => r.unregister()),
  );
}

let started = false;
export function setupServiceWorker() {
  ensureInstallPromptListeners();
  if (started || typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  started = true;
  if (isRefusedContext()) {
    void unregisterAppWorker();
    return;
  }
  void navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
}

/* ---------- "Install app" prompt ---------- */

let deferred: InstallPromptEvent | null = null;
let appInstalled = false;
const listeners = new Set<() => void>();
let installPromptListenersRegistered = false;

function ensureInstallPromptListeners() {
  if (installPromptListenersRegistered || typeof window === "undefined") return;
  installPromptListenersRegistered = true;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as InstallPromptEvent;
    listeners.forEach((listener) => listener());
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    appInstalled = true;
    listeners.forEach((listener) => listener());
  });
}

export function useInstallApp() {
  const [state, setState] = useState<{ canPrompt: boolean; isIos: boolean; installed: boolean; platform: InstallPlatform }>({ canPrompt: false, isIos: false, installed: false, platform: "desktop" });
  useEffect(() => {
    ensureInstallPromptListeners();
    const update = () => {
      const platform = installPlatform(navigator.userAgent, navigator.maxTouchPoints);
      const installed =
        appInstalled ||
        window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true;
      setState({ canPrompt: deferred !== null, isIos: platform === "ios", installed, platform });
    };
    update();
    listeners.add(update);
    const displayMode = window.matchMedia("(display-mode: standalone)");
    displayMode.addEventListener("change", update);
    return () => {
      listeners.delete(update);
      displayMode.removeEventListener("change", update);
    };
  }, []);

  const install = async (): Promise<"accepted" | "dismissed" | "ios" | "unavailable"> => {
    if (deferred) {
      const event = deferred;
      deferred = null;
      listeners.forEach((l) => l());
      return promptInstallation(event);
    }
    return state.isIos ? "ios" : "unavailable";
  };

  return { ...state, install };
}
