import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowDownAZ, ArrowUpRight, BookOpen, Feather, Search, X } from "lucide-react";
import { useState } from "react";
import { BookCover } from "@/components/site/BookCover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { authors, coverOf, novelsOf, type Author } from "@/lib/catalog";

export const Route = createFileRoute("/_reader/authors/")({
  head: () => ({
    meta: [
      { title: "Urdu Novel Writers — Novels Forever" },
      { name: "description", content: "Every writer in the Novels Forever audio library, with all of their novels in one place." },
      { property: "og:title", content: "Urdu Novel Writers — Novels Forever" },
      { property: "og:description", content: "Find audio novels by your favourite Urdu writer." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthorsPage,
});

function AuthorsPage() {
  const sorted = [...authors].sort((a, b) => b.novels.length - a.novels.length || a.name.localeCompare(b.name));
  const [q, setQ] = useState("");
  const [order, setOrder] = useState("collection");
  const term = q.trim().toLowerCase();
  const list = (term ? sorted.filter((a) => a.name.toLowerCase().includes(term)) : sorted)
    .sort((a, b) => order === "name" ? a.name.localeCompare(b.name) : b.novels.length - a.novels.length || a.name.localeCompare(b.name));
  const totalNovels = authors.reduce((total, a) => total + a.novels.length, 0);

  return (
    <div className="authors-page mx-auto max-w-7xl px-4 pb-20 pt-10 sm:px-6 sm:pt-14">
      <header className="author-reveal flex flex-col gap-7 border-b border-border pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-3 flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-primary"><Feather className="size-4" /> Novels Forever · The writers</p>
          <h1 className="font-display text-5xl font-semibold sm:text-6xl">Authors<span className="text-primary">.</span></h1>
          <p className="mt-3 text-sm text-muted-foreground sm:text-base">The names behind your favourite Urdu stories.</p>
        </div>
        <dl className="flex shrink-0 gap-7 sm:gap-10">
          <div><dt className="text-xs text-muted-foreground">Writers</dt><dd className="mt-1 font-display text-3xl text-primary">{authors.length}</dd></div>
          <div className="border-l border-border pl-7 sm:pl-10"><dt className="text-xs text-muted-foreground">Authored novels</dt><dd className="mt-1 font-display text-3xl text-primary">{totalNovels}</dd></div>
        </dl>
      </header>

      {!term && <section aria-labelledby="featured-authors" className="py-8">
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 id="featured-authors" className="font-display text-2xl font-semibold">In the spotlight</h2>
          <span className="text-xs text-muted-foreground">Our largest collections</span>
        </div>
        <div className="author-stagger grid gap-4 md:grid-cols-3">
          {sorted.slice(0, 3).map((author) => <FeaturedAuthor key={author.slug} author={author} />)}
        </div>
      </section>}

      <section aria-labelledby="all-authors" className="pt-7">
        <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-baseline gap-3"><h2 id="all-authors" className="font-display text-3xl font-semibold">All authors</h2><span aria-live="polite" className="text-xs text-muted-foreground">{list.length} writers</span></div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative sm:w-72">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search authors…" aria-label="Search writers" className="h-11 bg-card/50 pl-10 pr-10" />
              {q && <Button variant="ghost" size="icon-sm" aria-label="Clear search" className="absolute right-1.5 top-1.5" onClick={() => setQ("")}><X /></Button>}
            </div>
            <Select value={order} onValueChange={setOrder}>
              <SelectTrigger aria-label="Sort writers" className="h-11 gap-3 bg-card/50 sm:w-48"><ArrowDownAZ className="size-4 text-primary" /><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="collection">Most novels</SelectItem><SelectItem value="name">Name: A–Z</SelectItem></SelectContent>
            </Select>
          </div>
        </div>
        <div className="author-stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((author) => <AuthorCard key={author.slug} author={author} />)}
        </div>
        {list.length === 0 && <div className="py-16 text-center"><Search className="mx-auto mb-4 size-8 text-primary/60" /><h3 className="font-display text-2xl">No writer found</h3><p className="mt-2 text-sm text-muted-foreground">Try another name.</p><Button variant="link" className="mt-3" onClick={() => setQ("")}>Show all authors</Button></div>}
      </section>
    </div>
  );
}

function initials(name: string) {
  return name.split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join("");
}

function FeaturedAuthor({ author }: { author: Author }) {
  const books = novelsOf(author.novels).slice(0, 3);
  return (
    <Link to="/authors/$slug" params={{ slug: author.slug }} className="author-feature author-reveal group relative overflow-hidden rounded-lg border border-border bg-card transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <div className="flex items-start justify-between gap-3 px-5 pt-5">
        <div className="min-w-0"><p className="mb-1 text-[10px] uppercase tracking-[0.16em] text-primary">Featured writer</p><h3 className="break-words font-display text-2xl font-semibold">{author.name}</h3></div>
        <Feather className="mt-1 size-5 shrink-0 text-primary/60" />
      </div>
      <div className="author-books relative mx-auto mt-5 flex h-40 max-w-64 items-end justify-center gap-2 px-4" aria-hidden="true">
        {books.map((novel) => <div key={novel.slug} className="author-book relative h-32 w-24 shrink-0 overflow-hidden rounded-r-sm border border-primary/25 shadow-book"><BookCover novel={novel} eager /></div>)}
      </div>
      <div className="relative flex items-center justify-between border-t border-border bg-card px-5 py-4"><span className="flex items-center gap-2 text-xs text-muted-foreground"><BookOpen className="size-4 text-primary" />{author.novels.length} novels</span><span className="flex items-center gap-2 text-xs font-medium text-primary">Explore collection<ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></span></div>
    </Link>
  );
}

function AuthorCard({ author }: { author: Author }) {
  const books = novelsOf(author.novels).slice(0, 3);
  return (
    <Link to="/authors/$slug" params={{ slug: author.slug }} className="author-directory-card author-reveal group overflow-hidden rounded-lg border border-border bg-card/60 transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <div className="flex items-center gap-4 p-5">
        <span aria-hidden="true" className="flex size-12 shrink-0 items-center justify-center rounded-full border border-primary/30 bg-secondary font-display text-xl text-primary">{initials(author.name)}</span>
        <div className="min-w-0 flex-1"><h3 className="break-words font-display text-xl font-semibold transition-colors group-hover:text-primary">{author.name}</h3><p className="mt-1 text-xs text-muted-foreground">{author.novels.length} {author.novels.length === 1 ? "novel" : "novels"}</p></div>
        <ArrowUpRight className="size-4 shrink-0 text-primary/70 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
      </div>
      <div className="grid grid-cols-3 gap-1 border-t border-border p-2">
        {books.map((novel) => <div key={novel.slug} className="aspect-video overflow-hidden rounded-sm bg-muted"><img src={coverOf(novel)} alt={novel.name} loading="lazy" className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-105" /></div>)}
      </div>
    </Link>
  );
}
