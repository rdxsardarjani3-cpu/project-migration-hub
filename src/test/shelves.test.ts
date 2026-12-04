import { describe, expect, it } from "vitest";
import { matchesShelf, shelfOf, type Episode } from "@/lib/catalog";

const ep = (t: string): Episode => ({ id: "x", t, ep: null, s: null, d: 60, v: 0 });
const now = Date.parse("2026-11-26");

describe("novel shelves", () => {
  it("long novels includes complete series", () => {
    expect(matchesShelf({ format: "series", eps: [ep("Last Part")], shelf: "complete" }, "long", now)).toBe(true);
  });
  it("long novels includes ongoing series", () => {
    expect(matchesShelf({ format: "series", eps: [ep("Episode 1")], shelf: "ongoing" }, "long", now)).toBe(true);
  });
  it("long novels excludes short novels", () => {
    expect(matchesShelf({ format: "complete", eps: [ep("Complete Short Novel")] }, "long", now)).toBe(false);
  });
  it("one-video complete novels are short novels", () => {
    expect(shelfOf({ format: "complete", eps: [ep("Wohy To Hai | Complete Short Novel")] }, now)).toBe("short");
  });
  it("a series with a last part is complete", () => {
    expect(shelfOf({ format: "series", eps: [ep("Haq Mehar | Episode 1"), ep("Haq Mehar | Episode 4 | Last Part")], last: "2026-11-20" }, now)).toBe("complete");
  });
  it("a series uploaded recently without a last part is ongoing", () => {
    expect(shelfOf({ format: "series", eps: [ep("Ababeel | Episode 27")], last: "2026-11-19" }, now)).toBe("ongoing");
  });
  it("a series untouched for a long time is complete", () => {
    expect(shelfOf({ format: "series", eps: [ep("Man Yaram | Episode 18")], last: "2023-06-26" }, now)).toBe("complete");
  });
  it("the owner's choice wins", () => {
    expect(shelfOf({ format: "series", eps: [ep("Man Yaram | Episode 18")], last: "2023-06-26", shelf: "ongoing" }, now)).toBe("ongoing");
  });
});
