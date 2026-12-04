import { describe, expect, it } from "vitest";

import { episodeProblem, linkProblem, newNovelProblem, playlistId } from "@/lib/add-video";

const DRIVE = "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz012345/view?usp=sharing";

describe("add video: link step", () => {
  it("lets a YouTube link through", () => {
    expect(linkProblem("https://youtu.be/hKBrXDgq6HM")).toBeNull();
  });

  it("lets a shared Google Drive link through", () => {
    expect(linkProblem(DRIVE, true)).toBeNull();
  });

  it("stops a private Google Drive video and explains the sharing fix", () => {
    expect(linkProblem(DRIVE, false)).toMatch(/Anyone with the link/);
  });

  it("stops TeraBox and other sites", () => {
    expect(linkProblem("https://1024terabox.com/s/1EVpU917RtvEHp01iMEyxaA")).toMatch(/TeraBox/);
    expect(linkProblem("https://example.com/video")).not.toBeNull();
    expect(linkProblem("   ")).not.toBeNull();
  });
});

describe("add video: new novel step", () => {
  it("needs a name and at least one category", () => {
    expect(newNovelProblem({ name: "", cats: ["romance"] })).not.toBeNull();
    expect(newNovelProblem({ name: "Man Yaram", cats: [] })).not.toBeNull();
    expect(newNovelProblem({ name: "Man Yaram", cats: ["romance"] })).toBeNull();
  });

  it("rejects a playlist link that is not a YouTube playlist", () => {
    expect(newNovelProblem({ name: "Man Yaram", cats: ["romance"], playlist: "https://example.com" })).not.toBeNull();
    expect(playlistId("https://www.youtube.com/playlist?list=PLabcdef123456")).toBe("PLabcdef123456");
  });
});

describe("add video: episode step", () => {
  it("needs a title", () => {
    expect(episodeProblem({ title: " ", ep: "1" })).not.toBeNull();
    expect(episodeProblem({ title: "Episode 1", ep: "1" })).toBeNull();
  });

  it("needs an https cover link when one is given", () => {
    expect(episodeProblem({ title: "Episode 1", ep: "1", thumbUrl: "http://x.com/a.jpg" })).not.toBeNull();
  });
});
