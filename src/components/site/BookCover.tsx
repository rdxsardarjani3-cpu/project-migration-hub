import { type Novel, coverOf } from "@/lib/catalog";
import { coverSrc } from "@/lib/covers";

/**
 * Real-book look: a cloth-style cover with a spine crease, the full picture framed in the
 * middle like a printed plate, and the title set below it. Owner-uploaded covers fill the frame.
 */
export function BookCover({ novel, eager }: { novel: Novel; eager?: boolean }) {
  const own = coverSrc(novel.cover);
  const loading = eager ? undefined : "lazy";
  if (own) return <img src={own} alt="" loading={loading} className="h-full w-full object-cover" />;
  const pic = coverOf(novel);
  let h = 0;
  for (const c of novel.slug) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (
    <div
      className="relative flex h-full w-full flex-col items-center overflow-hidden px-[9%] pt-[18%] text-center"
      style={{ backgroundColor: novel.coverColor ?? `var(--cover-${h % 8})` }}
    >
      <div className="cloth-texture absolute inset-0" />
      {/* spine crease */}
      <div className="absolute inset-y-0 left-0 w-[7%] bg-linear-to-r from-ink/60 via-foreground/10 to-transparent" />
      <div className="absolute inset-y-0 left-[7%] w-px bg-ink/30" />
      {/* gold frame */}
      <div className="pointer-events-none absolute inset-[5%] left-[11%] rounded-[2px] border border-primary/60" />
      <div className="pointer-events-none absolute inset-[6.5%] left-[12.5%] rounded-[1px] border border-primary/25" />
      {/* gold metal corner protectors */}
      <span className="bg-gold absolute top-0 right-0 z-[1] size-[13%] shadow-md [clip-path:polygon(0_0,100%_0,100%_100%)]" />
      <span className="bg-gold absolute right-0 bottom-0 z-[1] size-[13%] shadow-md [clip-path:polygon(100%_0,100%_100%,0_100%)]" />
      <span className="absolute top-[1.5%] right-[1.5%] z-[1] size-[9%] border-t border-r border-ink/30" />
      <span className="absolute right-[1.5%] bottom-[1.5%] z-[1] size-[9%] border-r border-b border-ink/30" />
      <div className="relative z-10 w-full pl-[4%]">
        <p className="text-gold font-serif text-[clamp(0.6rem,1.1vw,0.85rem)] tracking-[0.25em] uppercase">Novels Forever</p>
        <div className="mx-auto mt-1 mb-[8%] h-px w-1/3 bg-primary/60" />
        <div className="mx-auto w-full rounded-[2px] bg-parchment p-[3%] shadow-lg shadow-ink/60 ring-1 ring-primary/50">
          <img src={pic} alt="" loading={loading} className="aspect-video w-full object-cover" />
        </div>
      </div>
    </div>
  );
}
