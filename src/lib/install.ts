export type InstallPlatform = "android" | "ios" | "desktop";

export function installPlatform(userAgent: string, maxTouchPoints: number): InstallPlatform {
  if (/iphone|ipad|ipod/i.test(userAgent) || (/Mac/i.test(userAgent) && maxTouchPoints > 1)) return "ios";
  return /android/i.test(userAgent) ? "android" : "desktop";
}

export interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export async function promptInstallation(event: InstallPromptEvent): Promise<"accepted" | "dismissed" | "unavailable"> {
  try {
    await event.prompt();
    return (await event.userChoice).outcome;
  } catch {
    return "unavailable";
  }
}