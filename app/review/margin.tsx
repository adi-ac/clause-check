"use client";
// Margin, the review screen from 768 wide up (review-screen.tsx picks it). Contract first: the contract is
// the page, and each rule is a note in the margin beside the clause it cites, opening in place as the flag box
// (flag-box.tsx). From 1280 wide the left sidebar lists the contracts. Below 768 the screen is Queue instead.

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { RuleResult } from "../../lib/pipeline/types.ts";
import {
  AppHeader, Chevron, ClauseText, ContractsNav,
  SHELL, StateDot, clauseDomId, markClass, notFoundLine, ref, useScrollToClause, type Props, type Review,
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
        className={`flex w-full items-center gap-2 rounded-note border border-card-edge bg-surface px-2.5 py-1.5 text-left hover:border-line-2 transition-[border-color,background-color] duration-150 ease-out active:bg-sunken pointer-coarse:min-h-11 ${
          passed ? "text-muted" : ""
        }`}
      >
        <StateDot r={r} />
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

/** One panel on the inset ground above the clauses: "Referenced, not uploaded" and its documents, a divider, then
 *  "Not in this contract" and its rules. Either part alone shows without the divider; neither, no panel. A rule's
 *  line reads like the documents line until its note is open, then takes the cited-quote highlight. */
function FrontBox({ r, notFound, sample }: { r: RuleResult; notFound: RuleResult[] } & Pick<Props, "sample">) {
  const docs = sample.run.missingDocuments;
  if (!docs.length && !notFound.length) return null;
  return (
    <div className="mb-(--doc-section) rounded-[16px] bg-inset px-4 py-3.5">
      {docs.length > 0 && (
        <section>
          <div className="font-semibold">Referenced, not uploaded</div>
          <p className="mt-1 text-ink-2">
            {docs.map((m, i) => (
              <span key={m.name}>
                {i > 0 && " · "}
                {m.name} <span className="text-muted">({m.mentionedIn.slice(0, 3).map((x) => ref(x.clauseId)).join(", ")}{m.mentionedIn.length > 3 ? ", …" : ""})</span>
              </span>
            ))}
          </p>
        </section>
      )}
      {docs.length > 0 && notFound.length > 0 && <div className="my-3.5 border-t border-front-rule" />}
      {notFound.length > 0 && (
        <section data-anchor="not-found" className="space-y-1">
          <div className="font-semibold">Not in this contract</div>
          {notFound.map((x) => {
            const line = `${x.ruleTitle}. ${notFoundLine(x, sample.documents)}`;
            return (
              <p key={x.ruleId} className="text-ink-2">
                {/* Highlighted when its note is open, but in its own gray ink, not the contract's (Adi, Dec 8). */}
                {x === r ? <mark className={markClass(x, "primary").replace("text-mark-ink", "text-mark-ink-2")}>{line}</mark> : line}
              </p>
            );
          })}
        </section>
      )}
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
  const hasFront = sample.run.missingDocuments.length > 0 || notFound.length > 0;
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
    <div className={SHELL} data-ready={ready || undefined}>
      <AppHeader sample={sample} samples={samples} review={review} sidebar />
      <main ref={page} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {/* One grid for the row. From 1280: three tracks, the contract in the middle at most --col-contract wide and
            the two outer tracks sharing what's left (each at least its column plus its gap), so on a wide screen the
            contract's center is the page's; the sidebar sits at the inner edge of the left track and the notes at the
            inner edge of the right one. Below 1280 the sidebar is hidden and the contract and notes are two tracks. */}
        <div ref={content} className="relative grid px-6 grid-cols-[minmax(0,1fr)_280px] gap-x-(--col-gap-notes-md) lg:grid-cols-[minmax(0,640px)_340px] lg:gap-x-(--col-gap-notes) xl:grid-cols-[minmax(calc(var(--col-side)_+_var(--col-gap-side)),1fr)_minmax(0,var(--col-contract))_minmax(calc(var(--col-notes)_+_var(--col-gap-notes)),1fr)] xl:gap-x-0">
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
                  const cited = r.quotes.some((q) => q.file === d.file && q.clauseId === c.id);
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

            <div className="relative xl:ml-(--col-gap-notes) xl:w-(--col-notes) xl:justify-self-start">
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
