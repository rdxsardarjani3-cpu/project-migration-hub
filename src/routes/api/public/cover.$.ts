import { createFileRoute } from "@tanstack/react-router";

const FILE_RE = /^[A-Za-z0-9_.-]{1,200}$/;

/** Serves a novel cover picture. Only files set as a novel's cover can be read (database rule). */
export const Route = createFileRoute("/api/public/cover/$")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const file = params._splat ?? "";
        if (!FILE_RE.test(file)) return new Response("Not found", { status: 404 });
        const url = process.env["SUPABASE_URL"];
        const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
        if (!url || !key) return new Response("Not configured", { status: 500 });
        const { createClient } = await import("@supabase/supabase-js");
        const client = createClient(url, key, {
          auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
          global: {
            fetch: (input, init) => {
              const headers = new Headers(init?.headers);
              if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
              headers.set("apikey", key);
              return fetch(input, { ...init, headers });
            },
          },
        });
        const { data, error } = await client.storage.from("novel-covers").download(file);
        if (error || !data) return new Response("Not found", { status: 404 });
        return new Response(data, {
          headers: {
            "Content-Type": data.type || "image/jpeg",
            "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
            "X-Content-Type-Options": "nosniff",
          },
        });
      },
    },
  },
});
