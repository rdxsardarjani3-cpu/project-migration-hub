import { useEffect, useState } from "react";
import { Apple, Check, Download, EllipsisVertical, PlusSquare, Share, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useInstallApp } from "@/lib/pwa";

export function InstallAppDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { platform, installed, canPrompt, install } = useInstallApp();
  const [selected, setSelected] = useState("android");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (open) {
      setSelected(platform === "ios" ? "ios" : "android");
      setNotice("");
    }
  }, [open, platform]);

  useEffect(() => {
    if (installed && open) onOpenChange(false);
  }, [installed, open, onOpenChange]);

  const onInstall = async () => {
    setBusy(true);
    const result = await install();
    setBusy(false);
    if (result === "accepted") onOpenChange(false);
    else setNotice(result === "dismissed" ? "Installation cancelled. You can try again from your browser menu." : "Use your browser menu to add Novels Forever to your home screen.");
  };

  return (
    <Dialog open={open && !installed} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto rounded-lg bg-card-grad gold-frame sm:max-w-md">
        <div className="flex items-center gap-4 pr-5">
          <img src="/icon-192.png" alt="Novels Forever app icon" width={64} height={64} className="h-16 w-16 shrink-0 rounded-lg" />
          <DialogHeader className="text-left">
            <DialogTitle className="font-display text-2xl text-primary">Install Novels Forever</DialogTitle>
            <DialogDescription>Your library, on your home screen.</DialogDescription>
          </DialogHeader>
        </div>
        <Tabs value={selected} onValueChange={(value) => { setSelected(value); setNotice(""); }}>
          <TabsList className="grid h-12 w-full grid-cols-2">
            <TabsTrigger value="android" className="h-10 gap-2"><Smartphone className="h-4 w-4" /> Android</TabsTrigger>
            <TabsTrigger value="ios" className="h-10 gap-2"><Apple className="h-4 w-4" /> iPhone / iPad</TabsTrigger>
          </TabsList>
          <TabsContent value="android" className="mt-5 space-y-5">
            <h3 className="font-semibold">Add to your Android phone</h3>
            <ol className="space-y-4 text-sm">
              <InstallStep number={1} icon={<Smartphone className="h-4 w-4" />}>Open this website in <strong>Chrome</strong> on your Android phone.</InstallStep>
              <InstallStep number={2} icon={<EllipsisVertical className="h-4 w-4" />}>Tap the three-dot menu and choose <strong>Add to Home screen</strong> or <strong>Install app</strong>.</InstallStep>
              <InstallStep number={3} icon={<Check className="h-4 w-4" />}>Confirm <strong>Install</strong>. Novels Forever appears on your home screen.</InstallStep>
            </ol>
            {canPrompt && platform !== "ios" && (
              <Button variant="gold" size="lg" className="w-full" disabled={busy} onClick={() => void onInstall()}>
                <Download /> {busy ? "Opening installation…" : platform === "android" ? "Install on Android" : "Install on this device"}
              </Button>
            )}
          </TabsContent>
          <TabsContent value="ios" className="mt-5 space-y-5">
            <h3 className="font-semibold">Add to your iPhone or iPad</h3>
            <ol className="space-y-4 text-sm">
              <InstallStep number={1} icon={<Apple className="h-4 w-4" />}>Open this website in <strong>Safari</strong>.</InstallStep>
              <InstallStep number={2} icon={<Share className="h-4 w-4" />}>Tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>. If needed, scroll down or choose <strong>Edit Actions</strong>.</InstallStep>
              <InstallStep number={3} icon={<PlusSquare className="h-4 w-4" />}>Keep <strong>Open as Web App</strong> on if shown, then tap <strong>Add</strong>.</InstallStep>
            </ol>
            <p className="text-sm text-muted-foreground">Apple requires this final step in Safari; a website cannot install itself automatically.</p>
          </TabsContent>
        </Tabs>
        {notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
        <Button variant="glass" className="w-full" onClick={() => onOpenChange(false)}>Done</Button>
      </DialogContent>
    </Dialog>
  );
}

function InstallStep({ number, icon, children }: { number: number; icon: React.ReactNode; children: React.ReactNode }) {
  return <li className="flex items-start gap-3"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-secondary font-semibold text-primary">{number}</span><div className="min-w-0 flex-1 leading-relaxed"><span className="mr-2 inline-flex align-text-bottom text-primary" aria-hidden="true">{icon}</span>{children}</div></li>;
}