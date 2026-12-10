"use client";
// Margin, the review screen from 768 wide up (review-screen.tsx picks it). Contract first: the contract is
// the page, and each rule is a note in the margin beside the clause it cites, opening in place as the flag box
// (flag-box.tsx). From 1280 wide the left sidebar lists the contracts. Below 768 the screen is Queue instead.

import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { RuleResult } from "../../lib/pipeline/types.ts";
import {
  AppHeader, Chevron, ClauseText, ContractsNav,
  MARGIN_GRID, NOTES_CELL, SHELL, StateIcon, clauseCount, clauseDomId, markClass, ref, useScrollToClause, type Props, type Review,
} from "./shared.tsx";
import { FlagBox } from "./flag-box.tsx";

function anchorOf(r: RuleResult) {
  const q = r.quotes.find((x) => x.role === "primary") ?? r.quotes[0];
  return q ? `${q.file}#${q.clauseId}` : null;
}

function Note({ r, review, playbook, sample }: { r: RuleResult; review: Review } & Pick<Props, "playbook" | "sample">) {
  const i = review.items.indexOf(r);
  const open = review.index === i;
  const passed = r.state === "passed";
  if (!open) {
    return (
      <button
        type="button"
        aria-expanded={false}
        onClick={() => review.select(i)}
        className={`flex w-full items-center gap-(--state-gap-note) rounded-note border border-card-edge bg-surface px-2.5 py-1.5 text-left hover:border-line-2 transition-[border-color,background-color] duration-150 ease-out active:bg-sunken pointer-coarse:min-h-11 ${
          passed ? "text-muted" : ""
        }`}
      >
        <StateIcon r={r} />
        <span className="min-w-0 flex-1 truncate font-medium text-ink">{r.ruleTitle}</span>
        <Chevron up={false} />
      </button>
    );
  }
  return (
    <div className={`relative rounded-note border border-card-edge bg-surface p-3.5 shadow-card ${passed ? "pb-(--note-pad-end)" : ""}`}>
      <FlagBox r={r} review={review} playbook={playbook} sample={sample} mode="note" />
    </div>
  );
}

/** The front box (Adi's picks, Dec 10, /proto/polish): one panel on the inset ground above the clauses, "Missing
 *  Clauses", one line per rule no clause addresses: the rule's title and a plain sentence. No icon, no documents
 *  section (the documents the contract names but nobody uploaded show in a note's Depends on row, and on phones in
 *  the full contract sheet). A rule's line takes the cited-quote mark, in its own gray, while its note is open. */
/** How a Missing Clauses line joins the rule's title and its sentence: production's colon, or (in /proto/missing, Dec
 *  10) a middot or an em dash, each with a capital after it. */
export type MissingJoin = "colon" | "middot" | "dash";
export const MissingJoinContext = createContext<MissingJoin>("colon");
export function missingLine(title: string, n: number, join: MissingJoin) {
  if (join === "middot") return `${title} · None of the contract's ${n} clauses covers it.`;
  if (join === "dash") return `${title} — None of the contract's ${n} clauses covers it.`;
  return `${title}: none of the contract's ${n} clauses covers it.`;
}

function FrontBox({ r, notFound, sample }: { r: RuleResult | undefined; notFound: RuleResult[] } & Pick<Props, "sample">) {
  const join = useContext(MissingJoinContext);
  if (!notFound.length) return null;
  const n = clauseCount(sample.documents);
  return (
    <div className="mb-(--doc-section) rounded-[16px] bg-inset px-4 py-3.5">
      <section data-anchor="not-found" className="space-y-1">
        <div className="font-semibold">Missing Clauses</div>
        {notFound.map((x) => {
          const line = missingLine(x.ruleTitle, n, join);
          return (
            <p key={x.ruleId} className="text-ink-2">
              {/* Marked when its note is open, but in its own gray ink, not the contract's (Adi, Dec 8). */}
              {x === r ? <mark className={markClass(x, "primary").replace("text-mark-ink", "text-mark-ink-2")}>{line}</mark> : line}
            </p>
          );
        })}
      </section>
    </div>
  );
}

/** On a review held by the caller (review-screen.tsx), so it carries over to Queue and back. */
export function Margin({ sample, samples, playbook, review }: Props & { review: Review }) {
  const { items, current: r } = review;
  const page = useRef<HTMLElement>(null);
  const content = useRef<HTMLDivElement>(null);
  useScrollToClause(page, r, 140);
  // The chevrons flip only after the first paint, so loading the page doesn't animate them.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const notFound = items.filter((x) => !anchorOf(x));
  const hasFront = notFound.length > 0;
  const anchored = items.filter((x) => anchorOf(x));

  // Place each note beside its clause, Docs-style: in contract order, pushed down past the one above.
  useLayoutEffect(() => {
    const box = content.current;
    if (!box) return;
    const place = () => {
      const base = box.getBoundingClientRect().top;
      const notes = [...box.querySelectorAll<HTMLElement>("[data-note]")];
      const wanted = notes.map((n) => {
        const a = box.querySelector<HTMLElement>(`[data-anchor="${CSS.escape(n.dataset.note!)}"]`);
        return a ? a.getBoundingClientRect().top - base : 0;
      });
      const order = notes.map((_, i) => i).sort((a, b) => wanted[a] - wanted[b]);
      let floor = 0;
      for (const i of order) {
        const top = Math.max(wanted[i], floor);
        notes[i].style.transform = `translateY(${top}px)`;
        floor = top + notes[i].offsetHeight + 6;
      }
      // Grow, never shrink, while the page is open: a collapsed note shortening the column would make the browser
      // clamp the scroll, and nothing should move on its own (Dec 10).
      box.style.minHeight = `${Math.max(floor + 200, parseFloat(box.style.minHeight) || 0)}px`;
    };
    place();
    const ro = new ResizeObserver(place);
    box.querySelectorAll("[data-note]").forEach((n) => ro.observe(n));
    ro.observe(box);
    return () => ro.disconnect();
  });

  return (
    <div className={SHELL} data-ready={ready || undefined}>
      <main ref={page} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <AppHeader sample={sample} samples={samples} layout="margin" />
        {/* Margin's row (MARGIN_GRID in shared.tsx): the header above is laid out on the same grid. */}
        <div ref={content} className={`relative ${MARGIN_GRID}`}>
            {/* The contracts, sticky; only where there's width for a third column */}
            <ContractsNav sample={sample} samples={samples} />

            <div className="min-w-0">
              <header className="pb-(--doc-section) pt-(--doc-page-top)">
                <h1 className="text-balance type-title text-doc-ink">{sample.documents[0].title}</h1>
                {sample.documents[0].parties && <p className="mt-(--doc-parties-gap) text-[14px] text-muted">{sample.documents[0].parties}</p>}
              </header>

              {/* What the contract leaves out: documents it names that weren't uploaded, and rules no clause addresses */}
              <FrontBox r={r} notFound={notFound} sample={sample} />

              {sample.documents.map((d) =>
                d.clauses.map((c, ci) => {
                  const cited = !!r?.quotes.some((q) => q.file === d.file && q.clauseId === c.id);
                  // Under the front box the contract starts with its first clause: no divider above it.
                  const first = hasFront && d === sample.documents[0] && ci === 0;
                  return (
                    <div key={d.file + c.id} id={clauseDomId(d.file, c.id)} data-anchor={`${d.file}#${c.id}`} className={`scroll-mt-4 pb-(--clause-above) ${first ? "" : `border-t pt-(--clause-below) border-hairline`}`}>
                      <div className="flex items-baseline gap-2">
                        <span className={`shrink-0 type-ref ${cited ? "type-ref-cited text-doc-ink" : "text-doc-faint"}`}>{ref(c.id)}</span>
                        <span className="type-clause-head text-doc-ink">{c.heading}</span>
                      </div>
                      <ClauseText clause={c} file={d.file} current={r} className="mt-(--clause-head-gap) type-clause text-doc-text" />
                    </div>
                  );
                }),
              )}
              <div className="h-[40vh]" />
            </div>

            <div className={`relative ${NOTES_CELL}`}>
              {[...notFound, ...anchored].map((x) => (
                <div key={x.ruleId} data-note={anchorOf(x) ?? "not-found"} className="absolute inset-x-0 top-0 pt-3">
                  <Note r={x} review={review} playbook={playbook} sample={sample} />
                </div>
              ))}
            </div>
        </div>
      </main>

    </div>
  );
}
