import { it, expect } from "vitest";
import { getNovel } from "@/lib/catalog";
it("hides shorts", () => { expect(getNovel("wohy-to-hai")).toBeFalsy(); expect(getNovel("janoon-ki-rah")).toBeTruthy(); });
