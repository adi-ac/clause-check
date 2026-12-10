"use client";
// Margin, the review screen from 768 wide up (review-screen.tsx picks it). Contract first: the contract is
// the page, and each rule is a note in the margin beside the clause it cites, opening in place as the flag box
// (flag-box.tsx). From 1280 wide the left sidebar lists the contracts. Below 768 the screen is Queue instead.

import { useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { RuleResult } from "../../lib/pipeline/types.ts";
import {
  AppHeader, Chevron, ClauseText, ContractLayoutContext, ContractsNav,
  MARGIN_GRID, NOTES_CELL, SHELL, StateIcon, clauseDomId, clauseRuns, locate, ref, useScrollToClause, type Props, type Review,
} from "./shared.tsx";
import { FlagBox } from "./flag-box.tsx";

function anchorOf(r: RuleResult) {
  const q = r.quotes.find((x) => x.role === "primary") ?? r.quotes[0];
  return q ? `${q.file}#${q.clauseId}` : null;
}

/** The vertical center of the first line of text in `el` from offset `at` on (skipping white space), in viewport
 *  pixels: a one-character range's box, whose middle is the line's middle, since the leading is split evenly. */
function lineCenter(el: HTMLElement, at: number) {
  // A run-in § number ([data-lead]) isn't the clause's text.
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement?.closest("[data-lead]") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  let left = at;
  for (let t = walk.nextNode() as Text | null; t; t = walk.nextNode() as Text | null) {
    const n = t.data.length;
    if (left >= n) { left -= n; continue; }
    let i = left;
    while (i < n && /\s/.test(t.data[i])) i++;
    if (i < n) {
      const range = document.createRange();
      range.setStart(t, i);
      range.setEnd(t, i + 1);
      const rect = range.getClientRects()[0] ?? range.getBoundingClientRect();
      return rect.top + rect.height / 2;
    }
    left = 0;
  }
  const r = el.getBoundingClientRect();
  return r.top + Math.min(r.height, 24) / 2;
}

/** The line a rule's note sits on (viewport pixels): its cited quote's first line, the clause's heading line, or the
 *  parties line (else the title) for a rule no clause addresses. */
function targetLine(box: HTMLElement, x: RuleResult | undefined) {
  if (!x) return null;
  const q = x.quotes.find((y) => y.role === "primary") ?? x.quotes[0];
  if (!q) {
    const p = box.querySelector<HTMLElement>("[data-parties]") ?? box.querySelector<HTMLElement>("h1");
    return p ? lineCenter(p, 0) : null;
  }
  const clause = box.querySelector<HTMLElement>(`[data-anchor="${CSS.escape(`${q.file}#${q.clauseId}`)}"]`);
  if (!clause) return null;
  const text = clause.querySelector<HTMLElement>("[data-clause-text]");
  const at = text ? locate(textOf(text), q.text) : null;
  if (!text || !at) return lineCenter(clause.querySelector<HTMLElement>("[data-clause-head]") ?? clause, 0);
  // The paragraph the quote starts in, then the offset within it.
  const paras = [...text.querySelectorAll<HTMLElement>("[data-at]")];
  const para = paras.filter((p) => Number(p.dataset.at) <= at[0]).pop() ?? paras[0];
  return lineCenter(para, at[0] - Number(para.dataset.at));
}

/** A clause's text as the data has it: its paragraphs' text, rejoined at their offsets (the breaks aren't in the page). */
function textOf(text: HTMLElement) {
  let out = "";
  for (const p of text.querySelectorAll<HTMLElement>("[data-at]")) {
    const lead = p.querySelector("[data-lead]")?.textContent ?? "";
    out = out.padEnd(Number(p.dataset.at), "\n") + (p.textContent ?? "").slice(lead.length);
  }
  return out;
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
        <span data-note-line className="min-w-0 flex-1 truncate font-medium text-ink">{r.ruleTitle}</span>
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

  const layout = useContext(ContractLayoutContext);
  const notFound = items.filter((x) => !anchorOf(x));
  const anchored = items.filter((x) => anchorOf(x));

  // Place each note beside the line it belongs to, Docs-style, in contract order, pushed down past the one above
  // (Adi, Dec 10): the first line of its title, collapsed or open, centered on the first line of its cited quote
  // (where the underline starts), or on the clause's heading line if the quote can't be found in the text; a rule no
  // clause addresses on the parties line under the title.
  useLayoutEffect(() => {
    const box = content.current;
    if (!box) return;
    const byRule = new Map(items.map((x) => [x.ruleId, x]));
    const place = () => {
      const notes = [...box.querySelectorAll<HTMLElement>("[data-note]")];
      const wanted = notes.map((n) => {
        const own = n.querySelector<HTMLElement>("[data-note-line]");
        const offset = own ? lineCenter(own, 0) - n.getBoundingClientRect().top : 0;
        const line = targetLine(box, byRule.get(n.dataset.note!));
        return line === null ? 0 : line - n.parentElement!.getBoundingClientRect().top - offset;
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
              {/* The hairline under the parties line is the first clause's, as every clause has one (Dec 10: the
                  Missing Clauses box is gone; a rule no clause addresses is a note beside the parties line). */}
              <header className={`pt-(--doc-page-top) ${layout.partiesRule ? "pb-(--clause-above)" : "pb-(--parties-space)"}`}>
                <h1 className="text-balance type-title text-doc-ink">{sample.documents[0].title}</h1>
                {sample.documents[0].parties && <p data-parties className="mt-(--doc-parties-gap) text-[14px] text-muted">{sample.documents[0].parties}</p>}
              </header>

              {sample.documents.map((d, di) => {
                const runs = clauseRuns(d.clauses);
                const h = layout.headings;
                return d.clauses.map((c, ci) => {
                  const cited = !!r?.quotes.some((q) => q.file === d.file && q.clauseId === c.id);
                  const run = runs[ci];
                  // Inside a run (not its first clause), the directions other than today drop the divider; "dividers"
                  // may keep a lighter one. The very first clause's divider is the one under the parties line.
                  const inside = h !== "today" && run.inRun && !run.first;
                  const top = di === 0 && ci === 0 && !layout.partiesRule ? "none" : !inside ? "rule" : h === "dividers" && layout.inner === "light" ? "light" : "space";
                  const num = <span className={`shrink-0 type-ref ${cited ? "type-ref-cited text-doc-ink" : "text-doc-faint"}`}>{ref(c.id)}</span>;
                  // What heads the clause: § and heading (today), § alone (a repeat dropped), nothing (run-in).
                  const head = h === "today" || h === "dividers" || !run.inRun || (h === "once" && run.first) ? "full" : h === "runin" ? "none" : "number";
                  return (
                    <div
                      key={d.file + c.id}
                      id={clauseDomId(d.file, c.id)}
                      data-anchor={`${d.file}#${c.id}`}
                      className={`scroll-mt-4 pb-(--clause-above) ${top === "rule" ? "border-t border-hairline pt-(--clause-below)" : top === "light" ? "border-t border-[color-mix(in_oklch,var(--color-hairline)_45%,var(--color-doc-bg))] pt-(--clause-below)" : ""}`}
                      style={top === "space" ? { marginTop: "calc(var(--run-gap) - var(--clause-above))" } : undefined}
                    >
                      {run.inRun && run.first && (h === "section" || h === "runin") && (
                        // The run's heading, once: "§14 Definitions" above the run, or the heading alone before run-in numbers.
                        <div className={`flex items-baseline gap-2 ${h === "section" ? "mb-(--run-gap)" : "mb-(--clause-head-gap)"}`}>
                          {h === "section" && run.section && <span className="shrink-0 type-ref text-doc-faint">{ref(run.section)}</span>}
                          <span className={`type-clause-head text-doc-ink ${h === "section" ? "not-italic" : ""}`}>{c.heading}</span>
                        </div>
                      )}
                      {head !== "none" && (
                        <div data-clause-head className="flex items-baseline gap-2">
                          {num}
                          {head === "full" && <span className="type-clause-head text-doc-ink">{c.heading}</span>}
                        </div>
                      )}
                      <ClauseText
                        clause={c}
                        file={d.file}
                        current={r}
                        lead={head === "none" ? <>{num}{" "}</> : undefined}
                        className={`${head === "none" ? "" : "mt-(--clause-head-gap)"} type-clause text-doc-text`}
                      />
                    </div>
                  );
                });
              })}
              <div className="h-[40vh]" />
            </div>

            <div className={`relative ${NOTES_CELL}`}>
              {[...notFound, ...anchored].map((x) => (
                <div key={x.ruleId} data-note={x.ruleId} className="absolute inset-x-0 top-0 pt-3">
                  <Note r={x} review={review} playbook={playbook} sample={sample} />
                </div>
              ))}
            </div>
        </div>
      </main>

    </div>
  );
}
