import { ClientOnly, createFileRoute, Link, notFound } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useState } from "react";
import { ArrowLeft, Download, Loader2, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { bumpStat, pdfDriveId } from "@/lib/community";
import { driveDownloadUrl, drivePreviewUrl } from "@/lib/drive-pdf";
import { getNovel } from "@/lib/catalog";
import { useMemberAccess } from "@/lib/membership";

// pdf.js is browser-only, so the reader loads after the page is in the browser.
const BookReader = lazy(() => import("@/components/reader/BookReader"));

export const Route = createFileRoute("/_reader/read/$slug")({
  loader: ({ params }) => {
    const novel = getNovel(params.slug);
    if (!novel) throw notFound();
    return { slug: novel.slug, seo: { name: novel.name, author: novel.author } };
  },
  head: ({ loaderData }) => {
    const n = loaderData?.seo;
    const title = n ? `Read ${n.name}${n.author ? ` by ${n.author}` : ""} — Novels Forever` : "Read — Novels Forever";
    const desc = n ? `Read ${n.name} as a book on Novels Forever, online or offline.` : "Read Urdu novels as a book.";
    return {
      meta: [
        { title },
        { name: "description", content: desc },
        { property: "og:title", content: title },
        { property: "og:description", content: desc },
        { property: "og:type", content: "book" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  notFoundComponent: () => (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="font-display text-4xl">Book not found</h1>
      <Link to="/pdfs" className="mt-4 inline-block text-primary underline">Back to the PDF library</Link>
    </div>
  ),
  component: ReadPage,
});

function ReaderLoading() {
  return (
    <div className="flex h-full items-center justify-center">
      <Loader2 className="h-10 w-10 animate-spin text-primary" />
    </div>
  );
}

function ReadPage() {
  const { slug } = Route.useLoaderData();
  const novel = getNovel(slug);
  if (!novel) throw notFound();
  return (
    <div className="bg-night fixed inset-0 z-50">
      <ClientOnly fallback={<ReaderLoading />}>
        <ReaderSwitch slug={slug} title={novel.name} author={novel.author ?? undefined} />
      </ClientOnly>
    </div>
  );
}

function ReaderSwitch({ slug, title, author }: { slug: string; title: string; author?: string | undefined }) {
  const [driveId, setDriveId] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    void pdfDriveId(slug).then((id) => {
      if (!live) return;
      setDriveId(id);
      if (id) void bumpStat(slug, "pdf_read");
    });
    return () => { live = false; };
  }, [slug]);

  const { rules, hasAccess } = useMemberAccess();
  if (driveId === undefined) return <ReaderLoading />;
  if (rules?.novels.has(slug) && !hasAccess) {
    return (
      <div className="mx-auto flex h-full max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <Lock className="h-10 w-10 text-primary" />
        <h1 className="font-display text-3xl">{title}</h1>
        <p className="text-muted-foreground">This book is for members. Choose a plan to unlock it.</p>
        <Button asChild variant="gold"><Link to="/plans">See plans</Link></Button>
        <Link to="/novels/$slug" params={{ slug }} className="text-sm text-primary underline">Back</Link>
      </div>
    );
  }
  if (!driveId) {
    return (
      <Suspense fallback={<ReaderLoading />}>
        <BookReader slug={slug} title={title} author={author} />
      </Suspense>
    );
  }
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <Link to="/novels/$slug" params={{ slug }} className="flex min-w-0 items-center gap-2 hover:text-primary">
          <ArrowLeft className="h-5 w-5 shrink-0" />
          <span className="truncate font-display text-lg">{title}</span>
        </Link>
        <Button asChild size="sm" variant="gold">
          <a href={driveDownloadUrl(driveId)} onClick={() => void bumpStat(slug, "pdf_download")} target="_blank" rel="noopener noreferrer">
            <Download /> Download
          </a>
        </Button>
      </div>
      <iframe src={drivePreviewUrl(driveId)} title={`Read ${title}`} className="w-full flex-1 border-0" allow="autoplay" />
    </div>
  );
}
