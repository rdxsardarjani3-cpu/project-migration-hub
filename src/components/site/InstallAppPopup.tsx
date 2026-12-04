import { useEffect, useState } from "react";
import { useInstallApp } from "@/lib/pwa";
import { InstallAppDialog } from "./InstallAppDialog";

const KEY = "nf-install-popup-dismissed";
const SNOOZE_MS = 3 * 24 * 60 * 60 * 1000; // ask again after 3 days
const DELAY_MS = 6000; // after the book intro has finished

function snoozed(): boolean {
  try {
    const at = Number(localStorage.getItem(KEY) ?? 0);
    return Number.isFinite(at) && Date.now() - at < SNOOZE_MS;
  } catch {
    return true;
  }
}

function snooze() {
  try {
    localStorage.setItem(KEY, String(Date.now()));
  } catch {
    /* ignore */
  }
}

/** Home-page popup inviting visitors to install Novels Forever as an app. */
export function InstallAppPopup() {
  const { installed } = useInstallApp();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (installed || snoozed()) return;
    const t = window.setTimeout(() => setOpen(true), DELAY_MS);
    return () => window.clearTimeout(t);
  }, [installed]);

  const close = () => {
    snooze();
    setOpen(false);
  };

  if (installed) return null;

  return (
    <InstallAppDialog open={open} onOpenChange={(value) => value ? setOpen(true) : close()} />
  );
}
