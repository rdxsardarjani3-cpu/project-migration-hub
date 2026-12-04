import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Inbox, MessageSquareReply } from "lucide-react";
import { SectionHeading } from "@/components/site/NovelCard";
import { LetterBox } from "@/components/site/LetterBox";
import { RequestForm } from "@/components/site/RequestForm";
import { OwnerReply } from "@/components/site/OwnerReply";
import { useIsOwner } from "@/lib/owner";
import { deleteRequest, replyToRequest, requestsQuery } from "@/lib/requests";

export const Route = createFileRoute("/_reader/requests")({
  head: () => ({
    meta: [
      { title: "Request Box — Novels Forever" },
      { name: "description", content: "Ask Novels Forever for a new novel or send any request, and see what other readers have asked for." },
      { property: "og:title", content: "Request Box — Novels Forever" },
      { property: "og:description", content: "Request a new Urdu audio novel and read replies from Novels Forever." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RequestsPage,
});

function RequestsPage() {
  const isOwner = useIsOwner();
  const qc = useQueryClient();
  const { data: requests, isLoading } = useQuery(requestsQuery());
  const refresh = () => qc.invalidateQueries({ queryKey: ["reader-requests"] });

  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
      <SectionHeading eyebrow="Ask for a story" title="Request box" />
      <div className="gold-frame mx-auto max-w-xl space-y-3 rounded-2xl bg-card-grad p-5">
        <LetterBox className="mx-auto h-24 w-24 animate-[float_3.5s_ease-in-out_infinite]" />
        <RequestForm />
      </div>

      <h2 className="mt-12 font-display text-3xl">All requests</h2>
      {isLoading && <p className="mt-4 text-sm text-muted-foreground">Loading requests…</p>}
      {!isLoading && (requests ?? []).length === 0 && (
        <div className="mt-6 rounded-xl border border-border p-8 text-center text-muted-foreground">
          <Inbox className="mx-auto h-8 w-8 text-primary" />
          <p className="mt-2">No requests yet — be the first!</p>
        </div>
      )}
      <ul className="mt-6 space-y-4">
        {(requests ?? []).map((r) => (
          <li key={r.id} className="rounded-xl border border-border bg-card-grad p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium">{r.name}</span>
              <span className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleDateString()}</span>
            </div>
            <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">{r.message}</p>
            {r.reply && (
              <div className="mt-3 rounded-lg border-l-2 border-primary bg-primary/5 p-3">
                <p className="flex items-center gap-1.5 text-xs font-medium text-primary">
                  <MessageSquareReply className="h-3.5 w-3.5" /> Reply from Novels Forever
                </p>
                <p className="mt-1 whitespace-pre-line text-sm">{r.reply}</p>
              </div>
            )}
            {isOwner && (
              <OwnerReply
                reply={r.reply}
                label="Reply"
                deleteLabel="Delete request"
                onSave={async (t) => { await replyToRequest(r.id, t); await refresh(); }}
                onDelete={async () => { await deleteRequest(r.id); await refresh(); }}
              />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
