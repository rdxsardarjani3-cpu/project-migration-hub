import { describe, expect, it } from "vitest";

import { coverOf, type Novel } from "@/lib/catalog";
import { coverLinkProblem, coverSrc } from "@/lib/covers";

const novel = (cover: string | null): Novel => ({
  slug: "x", name: "X", urdu: null, subtitle: null, untitled: false, author: null, authorSlug: null,
  cats: [], format: "series", playlist: null, duration: 0, views: 0, recent: 0,
  eps: [{ id: "hKBrXDgq6HM", t: "Ep 1", ep: 1, s: null, d: 0, v: 0 }], cover,
});

describe("novel thumbnail", () => {
  it("uses the owner's uploaded picture before the episode picture", () => {
    expect(coverOf(novel("cover:abc.jpg"))).toBe("/api/public/cover/abc.jpg");
  });
  it("uses a pasted https picture link", () => {
    expect(coverOf(novel("https://example.com/p.jpg"))).toBe("https://example.com/p.jpg");
  });
  it("falls back to the first episode's picture when no thumbnail is set", () => {
    expect(coverOf(novel(null))).toContain("hKBrXDgq6HM");
  });
  it("rejects picture links that are not https", () => {
    expect(coverLinkProblem("http://example.com/p.jpg")).not.toBeNull();
    expect(coverSrc("javascript:alert(1)")).toBeNull();
    expect(coverSrc("cover:../secret")).toBeNull();
  });
});
