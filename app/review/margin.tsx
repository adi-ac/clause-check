"use client";
// Margin, the review screen from 768 wide up (review-screen.tsx picks it). Contract first: the contract is
// the page, and each rule is a note in the margin beside the clause it cites, opening in place as the flag box
// (flag-box.tsx). From 1280 wide the left sidebar lists the contracts. Below 768 the screen is Queue instead.

import { useLayoutEffect, useRef } from "react";
import type { RuleResult } from "../../lib/pipeline/types.ts";
import {
  AppHeader, ClauseText, ContractsNav, DecisionChip, MissingDocs,
  NOTE_EDGE, NOTE_TICK, SHELL, StateDot, clauseDomId, notFoundLine, ref, stateKind, useScrollToClause, type Props, type Review,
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
        onClick={() => review.select(i)}
        className={`flex w-full items-center gap-2 rounded-md border px-2.5 py-1.5 text-left transition-[border-color,background-color] duration-150 ease-out active:bg-sunken pointer-coarse:min-h-11 ${
          passed ? "border-transparent text-muted hover:border-line" : "border-line bg-surface hover:border-line-2"
        }`}
      >
        <StateDot r={r} />
        <span className="min-w-0 flex-1 truncate font-medium text-ink">{r.ruleTitle}</span>
        {passed ? <span className="shrink-0 type-small">{r.dependsOnMissing.length ? "Passed*" : "Passed"}</span> : <DecisionChip r={r} review={review} />}
      </button>
    );
  }
  return (
    <div className={`relative rounded-lg border bg-surface p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_6px_20px_-8px_rgba(0,0,0,0.12)] ${NOTE_EDGE[stateKind(r)]}`}>
      <span aria-hidden className={`absolute -left-[13px] top-4 h-px w-3 ${NOTE_TICK[stateKind(r)]}`} />
      <FlagBox r={r} review={review} playbook={playbook} sample={sample} mode="note" />
    </div>
  );
}

/** On a review held by the caller (review-screen.tsx), so it carries over to Queue and back. */
export function Margin({ sample, samples, playbook, review }: Props & { review: Review }) {
  const { items, current: r } = review;
  const page = useRef<HTMLElement>(null);
  const content = useRef<HTMLDivElement>(null);
  useScrollToClause(page, r, 140);

  const notFound = items.filter((x) => !anchorOf(x));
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
      box.style.minHeight = `${floor + 200}px`;
    };
    place();
    const ro = new ResizeObserver(place);
    box.querySelectorAll("[data-note]").forEach((n) => ro.observe(n));
    ro.observe(box);
    return () => ro.disconnect();
  });

  return (
    <div className={SHELL}>
      <AppHeader sample={sample} samples={samples} review={review} sidebar />
      <main ref={page} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto flex max-w-[1240px] gap-x-8 px-6">
          {/* The contracts, sticky; only where there's width for a third column */}
          <ContractsNav sample={sample} samples={samples} />

          <div ref={content} className="relative grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_280px] gap-x-6 lg:grid-cols-[minmax(0,640px)_340px] lg:gap-x-8 xl:grid-cols-[minmax(0,640px)_360px]">
            <div className="min-w-0">
              <header className="pb-(--doc-section) pt-(--doc-page-top)">
                <h1 className="text-balance type-title text-doc-ink">{sample.documents[0].title}</h1>
                {sample.documents[0].parties && <p className="mt-1 text-[14px] text-muted">{sample.documents[0].parties}</p>}
                <MissingDocs run={sample.run} className="mt-3 type-small" />
              </header>

              {/* Not found: no clause to sit beside, so they sit above the contract */}
              {notFound.length > 0 && (
                <div data-anchor="not-found" className="mb-(--doc-section) space-y-2 rounded-lg border border-dashed border-line-2 bg-notfound-box px-4 py-3">
                  <div className="font-semibold">Not in this contract</div>
                  {notFound.map((x) => (
                    <p key={x.ruleId} className={x === r ? "text-ink" : "text-muted"}>
                      <span className="font-medium">{x.ruleTitle}.</span> {notFoundLine(x, sample.documents)}
                    </p>
                  ))}
                </div>
              )}

              {sample.documents.map((d) =>
                d.clauses.map((c) => {
                  const cited = r.quotes.some((q) => q.file === d.file && q.clauseId === c.id);
                  return (
                    <div key={d.file + c.id} id={clauseDomId(d.file, c.id)} data-anchor={`${d.file}#${c.id}`} className={`scroll-mt-4 border-t pt-(--clause-below) pb-(--clause-above) divider-groove ${cited ? "border-line-cited" : "border-groove-dark"}`}>
                      <div className="flex items-baseline gap-2">
                        <span className={`shrink-0 type-ref ${cited ? "type-ref-cited text-doc-ink" : "text-doc-faint"}`}>{ref(c.id)}</span>
                        <span className="type-clause-head text-doc-ink">{c.heading}</span>
                      </div>
                      <ClauseText clause={c} file={d.file} current={r} className="mt-1 type-clause text-doc-text" />
                    </div>
                  );
                }),
              )}
              <div className="h-[40vh]" />
            </div>

            <div className="relative">
              {[...notFound, ...anchored].map((x) => (
                <div key={x.ruleId} data-note={anchorOf(x) ?? "not-found"} className="absolute inset-x-0 top-0 pt-3">
                  <Note r={x} review={review} playbook={playbook} sample={sample} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>

    </div>
  );
}
