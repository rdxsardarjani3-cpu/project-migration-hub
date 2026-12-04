import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });

  it("puts every reader page behind sign-in and leaves only the sign-in pages open", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    const gated = (path: string) => router.matchRoutes(path).some((m) => m.routeId === "/_reader");

    for (const path of ["/", "/novels", "/novels/some-novel", "/authors", "/playlists", "/pdfs", "/plans", "/read/some-novel", "/requests", "/contact", "/nadia-nawaz"]) {
      expect(gated(path), path).toBe(true);
    }
    for (const path of ["/login", "/auth", "/reset-password"]) {
      expect(gated(path), path).toBe(false);
    }
  });
});
