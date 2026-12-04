import { describe, expect, it } from "vitest";
import { announcementIsEmpty } from "@/lib/announcements";
import { lockCodeProblem } from "@/lib/owner-lock";

describe("announcements", () => {
  it("needs text, a picture or a voice note", () => {
    expect(announcementIsEmpty({ title: " ", body: "" })).toBe(true);
    expect(announcementIsEmpty({ body: "", hasAudio: true })).toBe(false);
    expect(announcementIsEmpty({ body: "Nayi novel" })).toBe(false);
  });
});
describe("owner lock", () => {
  it("PIN is 4-8 digits, pattern 4+ dots, password 6+ chars", () => {
    expect(lockCodeProblem("pin", "123")).not.toBeNull();
    expect(lockCodeProblem("pin", "1234")).toBeNull();
    expect(lockCodeProblem("pattern", "1-2-3")).not.toBeNull();
    expect(lockCodeProblem("pattern", "1-2-3-6")).toBeNull();
    expect(lockCodeProblem("password", "abc12")).not.toBeNull();
    expect(lockCodeProblem("password", "abc123")).toBeNull();
  });
});
