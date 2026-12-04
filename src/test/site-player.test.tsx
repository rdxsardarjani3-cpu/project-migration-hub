import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SitePlayer } from "@/components/player/SitePlayer";

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  error: undefined as undefined | (() => void),
}));

vi.mock("@/components/player/youtube-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/components/player/youtube-api")>()),
  createEmbedPlayer: mocks.create,
}));

type EmbedEvents = {
  onReady(): void;
  onStateChange(e: { data: number }): void;
  onError(): void;
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.error = undefined;
  mocks.create.mockImplementation((_host: HTMLElement, _videoId: string, _domain: string, events: EmbedEvents) => {
    mocks.error = events.onError;
    return {
      playVideo: vi.fn(),
      pauseVideo: vi.fn(),
      seekTo: vi.fn(),
      getCurrentTime: () => 0,
      getDuration: () => 0,
      getPlayerState: () => -1,
      mute: vi.fn(),
      unMute: vi.fn(),
      isMuted: () => false,
      setVolume: vi.fn(),
      getVolume: () => 100,
      setPlaybackRate: vi.fn(),
      destroy: vi.fn(),
    };
  });
});

afterEach(cleanup);

describe("video player recovery", () => {
  it("creates a fresh player when the reader retries after a connection failure", async () => {
    render(<SitePlayer videoId="hKBrXDgq6HM" title="Man Yaram" />);
    expect(mocks.create).toHaveBeenCalledOnce();

    act(() => mocks.error?.());
    await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(2));
    act(() => mocks.error?.());
    expect(await screen.findByRole("button", { name: "Try again" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(3));
    expect(mocks.create.mock.calls[2]?.[2]).toBe("https://www.youtube-nocookie.com");
    expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
  });
});
