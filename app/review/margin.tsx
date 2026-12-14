"use client";
// Margin, the review screen from 768 wide up (review-screen.tsx picks it). Contract first: the contract is
// the page, and each rule is a note in the margin beside the clause it cites, opening in place as the flag box
// (flag-box.tsx). From 1280 wide the left sidebar lists the contracts. Below 768 the screen is Queue instead.

import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { RuleResult } from "../../lib/pipeline/types.ts";
import {
  AppHeader, Chevron, ContractsNav,
  MARGIN_GRID, NOTES_CELL, SHELL, StateIcon, clauseScrollTarget, locate, type Props, type Review,
} from "./shared.tsx";
import { ContractDocument } from "./contract-document.tsx";
import { FlagBox } from "./flag-box.tsx";
import { installNoteMotion } from "./note-motion.ts";

/** Where Margin's page ends (/proto/page-end, Dec 14; prototype only until Adi picks): A today's, the contract column
 *  ending in a 40vh spacer and the notes' grid at least 200px under the lowest note, growing only while the page is
 *  open; B the page ends `margin` under the contract or the lowest note, whichever is lower, growing only while an
 *  open note needs room and shrinking back once it closes (note-motion.ts holds the height until the collapse and any
 *  scroll end, then gives it back only as the reader scrolls up, below the window, so nothing shifts or clamps); C B,
 *  and while a note is open the page also keeps room for it to come to its usual place (its cited line 140px from the
 *  top), at most its own height. Production reads the default, A. */
export type PageEnd = { mode: "A" | "B" | "C"; margin: number };
export const PageEndContext = createContext<PageEnd>({ mode: "A", margin: 32 });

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

export function Note({ r, review, playbook, sample }: { r: RuleResult; review: Review } & Pick<Props, "playbook" | "sample">) {
  const i = review.items.indexOf(r);
  const open = review.index === i;
  const passed = r.state === "passed";
  if (!open) {
    return (
      <button
        type="button"
        aria-expanded={false}
        onClick={() => review.select(i)}
        className={`flex w-full cursor-pointer items-center gap-(--state-gap-note) h-(--pill-h) rounded-full border border-card-edge bg-surface px-2.5 text-left hover:border-line-2 transition-[border-color,background-color] duration-150 ease-out active:bg-sunken ${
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
    // Its corners (Dec 13): 18px at the top, 24px at the bottom over the decision buttons; a Passed note has no buttons
    // and takes the top's 18px at the bottom too. Its dividers are note-divider (Dec 13: note-rule's value in light, as
    // the phone's note; line's in dark), set as the phone's note sets line.
    <div className={`relative rounded-t-note-top border border-card-edge bg-surface p-3.5 shadow-card [--color-line:var(--color-note-divider)] ${passed ? "rounded-b-note-top pb-(--note-pad-end)" : "rounded-b-note-bottom"}`}>
      <FlagBox r={r} review={review} playbook={playbook} sample={sample} mode="note" />
    </div>
  );
}

/** On a review held by the caller (review-screen.tsx), so it carries over to Queue and back. */
export function Margin({ sample, samples, playbook, review }: Props & { review: Review }) {
  const { items, current: r } = review;
  const pageEnd = useContext(PageEndContext);
  const page = useRef<HTMLElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const notesCol = useRef<HTMLDivElement>(null);
  const placeNotes = useRef<() => void>(() => {});
  // The open rule's cited words go 140px below the pane's top when Margin scrolls to them: with the note's unfold,
  // on its clock (note-motion.ts), and at once when Margin mounts with a rule open (crossing 768 from Queue).
  const rule = useRef(r);
  rule.current = r;
  const scrollTarget = () => (page.current && rule.current ? clauseScrollTarget(page.current, rule.current, 140) : null);
  useEffect(() => {
    const to = scrollTarget();
    if (to !== null && page.current) page.current.scrollTop = to;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // The chevrons flip only after the first paint, so loading the page doesn't animate them.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, []);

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
      if (pageEnd.mode === "A") {
        // Grow, never shrink, while the page is open: a collapsed note shortening the column would make the browser
        // clamp the scroll, and nothing should move on its own (Dec 10).
        box.style.minHeight = `${Math.max(floor + 200, parseFloat(box.style.minHeight) || 0)}px`;
        return;
      }
      // B and C: the lowest note's bottom plus the end margin (floor carries the 6px stacking gap), never below what
      // note-motion holds (data-held-min: a toggle running, or the reader's scroll position after one).
      let natural = order.length ? floor - 6 + pageEnd.margin : 0;
      if (pageEnd.mode === "C") {
        const open = notes.find((n) => n.querySelector(":scope > div:not([data-unfold-copy])"));
        const line = open?.querySelector<HTMLElement>(":scope > div [data-note-line]");
        const pane = box.closest("main");
        if (open && line && pane) {
          const lineTop = line.getBoundingClientRect().top - box.getBoundingClientRect().top;
          const boxH = open.offsetHeight;
          natural = Math.max(natural, Math.min(lineTop - 140 + pane.clientHeight, natural + boxH));
        }
      }
      box.dataset.naturalMin = String(natural);
      box.style.minHeight = `${Math.max(natural, Number(box.dataset.heldMin) || 0)}px`;
    };
    placeNotes.current = place;
    place();
    const ro = new ResizeObserver(place);
    box.querySelectorAll("[data-note]").forEach((n) => ro.observe(n));
    ro.observe(box);
    return () => ro.disconnect();
  });

  // A note opening or closing unfolds (note-motion.ts; Adi's pick, Dec 14): it watches the notes' column for the swap
  // and runs it as one timeline, the scroll to the clause on the same clock, then has Margin place the notes once more
  // at rest.
  useEffect(() => {
    const col = notesCol.current;
    const pane = page.current;
    if (!col || !pane) return;
    return installNoteMotion(col, () => placeNotes.current(), pane, scrollTarget);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={SHELL} data-ready={ready || undefined}>
      <main ref={page} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <AppHeader sample={sample} samples={samples} layout="margin" />
        {/* Margin's row (MARGIN_GRID in shared.tsx): the header above is laid out on the same grid. */}
        <div ref={content} data-page-end={pageEnd.mode} className={`relative ${MARGIN_GRID}`}>
            {/* The contracts, sticky; only where there's width for a third column */}
            <ContractsNav sample={sample} samples={samples} />

            {/* The contract's hairlines in note-divider, the open note's dividers' color (Adi's pick, Dec 13,
                /proto/rule4): 0.935 in light, hairline's 0.269 in dark. The phone's sheet sets note-rule. */}
            <div className="min-w-0 [--color-hairline:var(--color-note-divider)]">
              {/* The contract (contract-document.tsx), shared with the phone's contract sheet. */}
              <ContractDocument sample={sample} current={r} />
              {pageEnd.mode === "A" ? <div className="h-[40vh]" /> : <div style={{ height: pageEnd.margin }} />}
            </div>

            <div ref={notesCol} className={`relative ${NOTES_CELL}`}>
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
