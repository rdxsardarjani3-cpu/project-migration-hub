import { afterEach, describe, expect, it, vi } from "vitest";

// Exercise the build configuration without starting Vite or its plugins.
vi.mock("@lovable.dev/vite-tanstack-config", () => ({ defineConfig: (config: unknown) => config }));
vi.mock("vite-plugin-pwa", () => ({ VitePWA: () => ({ name: "test-pwa" }) }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("Vercel announcement backend", () => {
  it("overrides stale deployment settings with this project's backend", async () => {
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("VITE_SUPABASE_URL", "https://old-project.example");
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "old-public-key");
    vi.stubEnv("VITE_SUPABASE_PROJECT_ID", "old-project");
    vi.stubEnv("VITE_HOSTED_ON_VERCEL", "");

    await import("../../vite.config");

    expect(process.env["VITE_SUPABASE_URL"]).toBe("https://nalyeyewgixbdlmvmkfe.supabase.co");
    expect(process.env["VITE_SUPABASE_PUBLISHABLE_KEY"]).toBe("sb_publishable_EcYzMJVBj0NDNNVPwchRbg_sXJ4iuFO");
    expect(process.env["VITE_SUPABASE_PROJECT_ID"]).toBe("nalyeyewgixbdlmvmkfe");
    expect(process.env["VITE_HOSTED_ON_VERCEL"]).toBe("1");
  });

  it("leaves Lovable preview settings unchanged", async () => {
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("VITE_SUPABASE_URL", "https://preview.example");
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "preview-public-key");
    vi.stubEnv("VITE_SUPABASE_PROJECT_ID", "preview-project");

    await import("../../vite.config");

    expect(process.env["VITE_SUPABASE_URL"]).toBe("https://preview.example");
    expect(process.env["VITE_SUPABASE_PUBLISHABLE_KEY"]).toBe("preview-public-key");
    expect(process.env["VITE_SUPABASE_PROJECT_ID"]).toBe("preview-project");
  });
});