import { describe, expect, it } from "vitest";
import { isShortClip } from "@/lib/catalog";

const ep = (d: number) => ({ id: "x", t: "t", ep: null, s: null, d, v: 0 });
describe("short clips", () => {
  it("hides videos under 5 minutes", () => {
    expect(isShortClip(ep(59))).toBe(true);
    expect(isShortClip(ep(299))).toBe(true);
  });
  it("keeps 5 minutes and longer, and unknown length", () => {
    expect(isShortClip(ep(300))).toBe(false);
    expect(isShortClip(ep(0))).toBe(false);
  });
});
