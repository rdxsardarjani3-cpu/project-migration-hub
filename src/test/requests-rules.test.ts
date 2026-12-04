import { describe, expect, it, vi, beforeEach } from "vitest";

const insert = vi.fn(async (_row: unknown) => ({ error: null }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ insert }) },
}));

import { MAX_REQUEST_CHARS, sendRequest } from "@/lib/requests";

describe("request box rules", () => {
  beforeEach(() => insert.mockClear());

  it("refuses an empty request", async () => {
    await expect(sendRequest("Ali", "   ")).rejects.toThrow();
    expect(insert).not.toHaveBeenCalled();
  });

  it("keeps requests to 1000 characters", async () => {
    expect(MAX_REQUEST_CHARS).toBe(1000);
    await sendRequest("Ali", "x".repeat(1500));
    const row = insert.mock.calls[0]?.[0] as { message: string };
    expect(row.message).toHaveLength(1000);
  });
});
