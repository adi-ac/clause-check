"use client";
// Margin, the review screen from 768 wide up (review-screen.tsx picks it). Contract first: the contract is
// the page, and each rule is a note in the margin beside the clause it cites, opening in place as the flag box
// (flag-box.tsx). From 1280 wide the left sidebar lists the contracts. Below 768 the screen is Queue instead.

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { RuleResult } from "../../lib/pipeline/types.ts";
import {
  AppHeader, Chevron, ContractsNav,
  MARGIN_GRID, NOTES_CELL, SHELL, StateIcon, locate, useScrollToClause, type Props, type Review,
} from "./shared.tsx";
import { ContractDocument } from "./contract-document.tsx";
import { FlagBox } from "./flag-box.tsx";
import {
  getMarginMotion, marginMotionRunning, runMarginMotion, scrollWithNote, stopMarginMotion, useMarginMotion,
  whenMarginMotionIdle, type NoteChange,
} from "./margin-motion.ts";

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
  // How a note opens and closes: production runs "today" (margin-motion.ts; /proto/margin-motion tries others).
  const motion = useMarginMotion();
  useScrollToClause(page, r, 140, undefined, motion.mode !== "today" && motion.scroll === "with" ? (pane, top) => scrollWithNote(pane, top, true) : null);
  // Where each note was last placed, and the element in it, so a change of the open note can animate from there.
  const placed = useRef<{ index: number; sample: string; top: Map<string, number>; height: Map<string, number>; child: Map<string, Element> } | null>(null);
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
    const place = (armed: boolean) => {
      const notes = [...box.querySelectorAll<HTMLElement>("[data-note]")];
      // A change of the open note (not on load, a contract switch or a resize), outside today's motion: where each
      // note is now, mid-animation included, and how much of a box still closing or opening shows.
      const prev = placed.current;
      const animate = armed && !!prev && prev.sample === sample.id && getMarginMotion().mode !== "today";
      const from = new Map<string, number>();
      const shown = new Map<string, number>();
      if (animate) {
        for (const n of notes) {
          const id = n.dataset.note!;
          const moving = n.getAnimations().length > 0;
          from.set(id, moving ? new DOMMatrixReadOnly(getComputedStyle(n).transform).m42 : (prev.top.get(id) ?? 0));
          const cap = n.querySelector<HTMLElement>(":scope > [data-motion-cap]");
          if (cap && cap.getAnimations().length) shown.set(id, cap.offsetHeight + new DOMMatrixReadOnly(getComputedStyle(cap).transform).m42);
        }
        stopMarginMotion();
      }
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

      const next = { index: review.index, sample: sample.id, top: new Map<string, number>(), height: new Map<string, number>(), child: new Map<string, Element>() };
      notes.forEach((n) => {
        const id = n.dataset.note!;
        next.top.set(id, new DOMMatrixReadOnly(n.style.transform).m42);
        next.height.set(id, n.offsetHeight);
        if (n.firstElementChild) next.child.set(id, n.firstElementChild);
      });
      placed.current = next;
      if (!animate || !prev) return;
      const change: NoteChange = { moves: notes.map((n) => ({ el: n, from: from.get(n.dataset.note!) ?? 0, to: next.top.get(n.dataset.note!)! })) };
      for (const n of notes) {
        const id = n.dataset.note!;
        const was = prev.child.get(id);
        const now = n.firstElementChild as HTMLElement | null;
        if (!was || !now || was === now) continue;
        const inset = (now as HTMLElement).offsetTop;
        if (now.tagName !== "BUTTON")
          change.opened = { wrapper: n, box: now, pill: was.isConnected ? null : (was as HTMLElement), pillH: (prev.height.get(id) ?? 0) - inset };
        else {
          const boxH = (prev.height.get(id) ?? 0) - inset;
          change.closed = { wrapper: n, pill: now, box: was.isConnected ? null : (was as HTMLElement), boxH, shown: shown.get(id) ?? boxH };
        }
      }
      runMarginMotion(change);
    };
    const armed = placed.current !== null && placed.current.index !== review.index;
    place(armed);
    // A resize re-places the notes, but not while they're moving (a title mid-flight can't be measured): once they land.
    const ro = new ResizeObserver(() => (marginMotionRunning() ? whenMarginMotionIdle(() => place(false)) : place(false)));
    box.querySelectorAll("[data-note]").forEach((n) => ro.observe(n));
    ro.observe(box);
    return () => ro.disconnect();
  });

  return (
    <div className={SHELL} data-ready={ready || undefined} data-margin-motion={motion.mode !== "today" ? motion.mode : undefined}>
      <main ref={page} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <AppHeader sample={sample} samples={samples} layout="margin" />
        {/* Margin's row (MARGIN_GRID in shared.tsx): the header above is laid out on the same grid. */}
        <div ref={content} className={`relative ${MARGIN_GRID}`}>
            {/* The contracts, sticky; only where there's width for a third column */}
            <ContractsNav sample={sample} samples={samples} />

            <div className="min-w-0">
              {/* The contract (contract-document.tsx), shared with the phone's contract sheet. */}
              <ContractDocument sample={sample} current={r} />
              <div className="h-[40vh]" />
            </div>

            <div data-notes-col className={`relative ${NOTES_CELL}`}>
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
