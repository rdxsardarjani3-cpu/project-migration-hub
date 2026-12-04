import { describe, expect, it } from "vitest";
import { driveIdFromLink, driveDownloadUrl } from "@/lib/drive-pdf";

describe("drive pdf links", () => {
  it("reads the file id from a share link", () => {
    expect(driveIdFromLink("https://drive.google.com/file/d/1gRG20ZopJSrq7EUzk4O9JH_tJvlj9T00/view?usp=sharing")).toBe("1gRG20ZopJSrq7EUzk4O9JH_tJvlj9T00");
  });
  it("rejects links that are not Drive files", () => {
    expect(driveIdFromLink("https://example.com/book.pdf")).toBeNull();
  });
  it("builds a direct download link", () => {
    expect(driveDownloadUrl("abc")).toBe("https://drive.google.com/uc?export=download&id=abc");
  });
});
