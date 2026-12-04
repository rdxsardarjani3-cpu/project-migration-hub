/** A golden box overflowing with little letters. */
export function LetterBox({ className = "" }: { className?: string }) {
  const letters = [
    { x: 14, y: 8, r: -18 },
    { x: 34, y: 2, r: 8 },
    { x: 52, y: 10, r: 22 },
    { x: 24, y: 18, r: 4 },
    { x: 44, y: 20, r: -10 },
  ];
  return (
    <svg viewBox="0 0 90 90" className={className} aria-hidden>
      {letters.map((l, i) => (
        <g key={i} transform={`translate(${l.x} ${l.y}) rotate(${l.r} 12 9)`}>
          <rect width="24" height="17" rx="2" className="fill-foreground" />
          <path d="M1 1 L12 10 L23 1" className="stroke-primary" strokeWidth="1.6" fill="none" />
          <circle cx="12" cy="12" r="2" className="fill-primary-glow" />
        </g>
      ))}
      <rect x="8" y="38" width="74" height="48" rx="6" className="fill-primary" />
      <rect x="4" y="32" width="82" height="12" rx="4" className="fill-primary-glow" />
      <rect x="41" y="32" width="8" height="54" className="fill-background" opacity="0.3" />
    </svg>
  );
}
