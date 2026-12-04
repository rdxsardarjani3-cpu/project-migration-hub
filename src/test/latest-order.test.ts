import { describe, expect, it } from "vitest";
import { buildCatalog } from "@/lib/catalog";

const newest = (view: ReturnType<typeof buildCatalog>) => [...view.novels].sort((a, b) => b.recent - a.recent)[0]?.slug;

describe("latest uploads", () => {
  it("puts a novel the owner just added at the top", () => {
    const view = buildCatalog({
      version: "t1",
      novels: [{ slug: "brand-new-novel", name: "Brand New Novel", urdu: null, subtitle: null, author: null, cats: [], format: "series", playlist: null, hidden: false, updated_at: "2026-11-24T00:00:00Z" }],
      videos: [{ video_id: "gd-newfile123", novel_slug: "brand-new-novel", title: "Episode 1", ep: 1, season: null, duration_sec: 1800, views: 0, hidden: false, published_at: null, created_at: "2026-11-24T00:00:00Z" }],
      categories: [],
    });
    expect(newest(view)).toBe("brand-new-novel");
  });
});
