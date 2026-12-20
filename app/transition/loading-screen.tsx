"use client";
// The loading screen between a landing card and the review (Adi's picks, Dec 20, from /proto/loading, deleted;
// docs/decisions/2026-12-20-loading.md). page-transition.tsx shows it; /system holds it on one step.
// - The page's ground, full page, no header, in both themes. Dot Grid Ripple (dot-grid-ripple.css) centred, at
//   --loader-size, in the brand orange (`brand`), aria-hidden. Below 768 the loader and the line take their phone roles
//   (--loader-size-phone 49px, --loading-line-size-phone 20px; Adi's picks, Dec 20, /proto/loading-phone and
//   /proto/loader-phone).
// - The line --loading-gap under it, in type-loading-line (Drummond italic 450, 18.5px at 1.45) in muted: three steps
//   (LOADING_WORDS), each a third of the time shown, from one to the next as ChartReader's StatusSwap does (the
//   status-* rules in globals.css): the old words fade out over --motion-status-out, the new in over --motion-status-in
//   from --motion-status-lag, in one grid cell, so nothing moves. The first words come with the screen.
// - One live region: the root is role="status", labelled with the contract it opens ("Opening Northwind's contract");
//   the current words are in it, the leaving ones aria-hidden until they've gone. The root takes focus while the
//   screen shows, with no ring (data-focus-quiet).

import { useEffect, useState, type Ref } from "react";
import "./dot-grid-ripple.css";

/** The loading screen's words (Adi's pick D, Dec 20): the line's three steps, and the screen's label. */
export const LOADING_WORDS = {
  steps: ["Finding the clauses", "Matching them to the rules", "Lining up the notes"],
  label: (company: string) => `Opening ${company}’s contract`,
};

// The loader's markup, as the site's HTML (each dot's distance from the centre, --d, staggers its pulse).
const DOTS = [2.83, 2.24, 2.0, 2.24, 2.83, 2.24, 1.41, 1.0, 1.41, 2.24, 2.0, 1.0, 0.0, 1.0, 2.0, 2.24, 1.41, 1.0, 1.41, 2.24, 2.83, 2.24, 2.0, 2.24, 2.83];

/** Dot Grid Ripple. Its animations start as it mounts, so it begins on its first frame. */
export function DotGridRipple() {
  return (
    <div className="ldr-dot-grid-ripple" aria-hidden data-loader="">
      {DOTS.map((d, k) => (
        <span key={k} style={{ "--d": d } as React.CSSProperties} />
      ))}
    </div>
  );
}

type Leaving = { text: string; n: number };
/** The line: the leaving words aria-hidden in the same cell until they've gone, the coming ones fading in (ChartReader's
 *  StatusSwap). The first words have no fade of their own. */
function StatusSwap({ words }: { words: string }) {
  const [coming, setComing] = useState({ text: words, after: false });
  const [leaving, setLeaving] = useState<Leaving | null>(null);
  if (words !== coming.text) {
    setLeaving({ text: coming.text, n: (leaving?.n ?? 0) + 1 });
    setComing({ text: words, after: true });
  }
  return (
    <div className="status-swap">
      {leaving && (
        <p key={leaving.n} aria-hidden="true" className="status-out type-loading-line text-muted" onAnimationEnd={(e) => e.target === e.currentTarget && setLeaving(null)}>
          {leaving.text}
        </p>
      )}
      <p className="type-loading-line text-muted">
        <span key={coming.text} className="status-in block" data-after={coming.after ? "" : undefined}>
          {coming.text}
        </span>
      </p>
    </div>
  );
}

/** Which step shows: the first at once, each next a third of `shown` (ms) after `start` (performance.now()). */
function useStep(shown: number, start: number | null) {
  const [k, setK] = useState(0);
  useEffect(() => {
    setK(0);
    if (start === null) return;
    const every = shown / LOADING_WORDS.steps.length;
    const ids = LOADING_WORDS.steps.slice(1).map((_, i) => window.setTimeout(() => setK(i + 1), Math.max(0, start + every * (i + 1) - performance.now())));
    return () => ids.forEach(clearTimeout);
  }, [shown, start]);
  return k;
}

/** The loading screen. `start` and `shown` step the line (null holds it on `held`, as /system does); `className` places
 *  it (fixed over the page in the transition, in a frame in /system). */
export function LoadingScreen({ company, start = null, shown = 0, held = 0, className = "", ref }: { company: string; start?: number | null; shown?: number; held?: number; className?: string; ref?: Ref<HTMLDivElement> }) {
  const stepping = useStep(shown, start);
  const k = start === null ? held : stepping;
  return (
    <div ref={ref} role="status" aria-label={LOADING_WORDS.label(company)} tabIndex={-1} data-focus-quiet="" className={`flex flex-col items-center justify-center bg-page px-6 text-center max-md:[--loader-size:var(--loader-size-phone)] max-md:[--loading-line-size:var(--loading-line-size-phone)] ${className}`}>
      <DotGridRipple />
      <div className="mt-(--loading-gap)">
        <StatusSwap words={LOADING_WORDS.steps[k]} />
      </div>
    </div>
  );
}
