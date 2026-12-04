import { describe, expect, it, vi } from "vitest";
import { installPlatform, promptInstallation, type InstallPromptEvent } from "@/lib/install";

describe("phone installation", () => {
  it("selects Android for Android phones", () => {
    expect(installPlatform("Mozilla/5.0 (Linux; Android 14) Chrome/130", 5)).toBe("android");
  });
  it("selects iOS for iPhones and iPads including desktop-mode iPads", () => {
    expect(installPlatform("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)", 5)).toBe("ios");
    expect(installPlatform("Mozilla/5.0 (iPad; CPU OS 18_0)", 5)).toBe("ios");
    expect(installPlatform("Mozilla/5.0 (Macintosh; Intel Mac OS X)", 5)).toBe("ios");
    expect(installPlatform("Mozilla/5.0 (Macintosh; Intel Mac OS X)", 0)).toBe("desktop");
  });
  it("opens the browser prompt and preserves its accepted outcome", async () => {
    const prompt = vi.fn(async () => {});
    const event = Object.assign(new Event("beforeinstallprompt"), { prompt, userChoice: Promise.resolve({ outcome: "accepted" as const }) }) satisfies InstallPromptEvent;
    expect(await promptInstallation(event)).toBe("accepted");
    expect(prompt).toHaveBeenCalledOnce();
  });
  it("does not treat a cancelled prompt as an installation", async () => {
    const event = Object.assign(new Event("beforeinstallprompt"), { prompt: async () => {}, userChoice: Promise.resolve({ outcome: "dismissed" as const }) });
    expect(await promptInstallation(event)).toBe("dismissed");
  });
  it("falls back to instructions when the browser refuses installation", async () => {
    const event = Object.assign(new Event("beforeinstallprompt"), { prompt: async () => { throw new Error("Not supported"); }, userChoice: Promise.resolve({ outcome: "dismissed" as const }) });
    expect(await promptInstallation(event)).toBe("unavailable");
  });
});