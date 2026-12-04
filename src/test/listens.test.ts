import { describe, expect, it } from "vitest";
import { buildCatalog, EMPTY_OVERRIDES } from "@/lib/catalog";
import { isNewListen } from "@/lib/listens";

describe("site listens", () => {
  it("starts every novel at zero, ignoring YouTube views", () => {
    const view = buildCatalog(EMPTY_OVERRIDES);
    expect(view.novels.length).toBeGreaterThan(0);
    expect(view.novels.every((n) => n.views === 0)).toBe(true);
  });

  it("shows only listens counted on this site", () => {
    const view = buildCatalog({ ...EMPTY_OVERRIDES, version: "l1", siteViews: { "man-yaram": 7 } });
    expect(view.novels.find((n) => n.slug === "man-yaram")?.views).toBe(7);
    expect(view.novels.filter((n) => n.slug !== "man-yaram").every((n) => n.views === 0)).toBe(true);
  });

  it("counts a part once per visit", () => {
    const seen = new Set<string>();
    expect(isNewListen(seen, "man-yaram", "ep1")).toBe(true);
    expect(isNewListen(seen, "man-yaram", "ep1")).toBe(false);
    expect(isNewListen(seen, "man-yaram", "ep2")).toBe(true);
  });
});
