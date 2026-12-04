import { Download } from "lucide-react";
import { useState } from "react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { useInstallApp } from "@/lib/pwa";
import { InstallAppDialog } from "./InstallAppDialog";

/** "Install app" button. Hidden once the site is already opened as an installed app. */
export function InstallAppButton({ className, variant = "glass", size = "sm" }: Pick<ButtonProps, "className" | "variant" | "size">) {
  const { installed, install } = useInstallApp();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  if (installed) return null;

  const onInstall = async () => {
    setBusy(true);
    const result = await install();
    setBusy(false);
    // Keep the click's user activation for the native prompt; help is only a fallback.
    if (result === "ios" || result === "unavailable") setOpen(true);
  };

  return (
    <>
    <Button type="button" variant={variant} size={size} className={className} disabled={busy} onClick={() => void onInstall()}>
      <Download /> Install
    </Button>
    <InstallAppDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
