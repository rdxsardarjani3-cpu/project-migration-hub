import { useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** 3×3 pattern lock: drag (or tap) across dots; reports the dot order like "1-5-9-6". */
export function PatternPad({ onDone, className }: { onDone: (code: string) => void; className?: string }) {
  const [path, setPath] = useState<number[]>([]);
  const drawing = useRef(false);
  const add = (n: number) => setPath((p) => (p.includes(n) ? p : [...p, n]));
  const finish = () => {
    if (!drawing.current) return;
    drawing.current = false;
    setPath((p) => {
      if (p.length) onDone(p.join("-"));
      return [];
    });
  };
  const pos = (n: number) => ({ x: ((n - 1) % 3) * 80 + 40, y: Math.floor((n - 1) / 3) * 80 + 40 });
  return (
    <div
      className={cn("relative mx-auto size-60 touch-none select-none", className)}
      onPointerUp={finish}
      onPointerLeave={finish}
      onPointerMove={(e) => {
        if (!drawing.current) return;
        const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
        const n = Number(el?.dataset["dot"]);
        if (n) add(n);
      }}
    >
      <svg className="pointer-events-none absolute inset-0" viewBox="0 0 240 240">
        <polyline
          points={path.map((n) => `${pos(n).x},${pos(n).y}`).join(" ")}
          fill="none"
          stroke="var(--primary)"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <div className="grid size-full grid-cols-3">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
          <div key={n} className="flex items-center justify-center">
            <span
              data-dot={n}
              aria-label={`Dot ${n}`}
              onPointerDown={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
                drawing.current = true;
                setPath([n]);
              }}
              className={cn(
                "size-12 rounded-full border-2 transition-all",
                path.includes(n) ? "scale-110 border-primary bg-primary/40 shadow-[0_0_18px_var(--primary)]" : "border-border bg-muted/40",
              )}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
