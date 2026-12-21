"use client";
// Prototype only (/proto/share, Dec 20; reworked Dec 21): the page inside /proto/share's frame, Margin (margin.tsx) on
// Northwind reworked for a social share image, so a whole open note shows above the fold at 1440 × 900 and 1200 × 630.
// Only what the page draws changes; data/northwind-msa.json, the key and the saved run are as they are:
// - Northwind's top reads as a real contract would: the term first under natural numbering (rework.ts), as one clause,
//   §1.1 Term and Renewal, or two, §1.1 Initial Term and §1.2 Renewal; then §2.1 Definitions, §3.1 Access to the
//   Services and the rest. (Until Dec 21 the open rule's clause was moved to the front, so §3.2 sat above §1.1.)
// - the not-found notes beside the parties line are hidden unless the Tune card shows them;
// - the open rule (a flagged or passed rule; Auto-renewal term ≤ 12 months, in §1.1, at first) is open on load with its
//   quote underlined, and nothing else is open; the page loads at its top for a rule cited in §1, else scrolled to the
//   rule's cited words as the review does (140px below the top);
// - its suggested decision can show as chosen; the theme is Light or Dark, set on this frame's <html> only (never
//   kept, so the app's own choice is untouched).
// It takes its settings from ?c= on load and then from the page around it (postMessage), and reports the open note's
// edges back. No note motion (note-motion.ts): a change shows at once. Never merged: delete app/proto/share before the
// next merge of refine.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { buildHandoff } from "../../../lib/handoff.ts";
import type { RuleResult } from "../../../lib/pipeline/types.ts";
import { rework } from "./rework.ts";
import { ContractDocument } from "../../review/contract-document.tsx";
import { HandoffContext, HandoffDialog, type HandoffState } from "../../review/handoff.tsx";
import { Note } from "../../review/margin.tsx";
import { AppHeader, ContractsNav, MARGIN_GRID, NOTES_CELL, SHELL, clauseScrollTarget, firstCited, locate, useReview, type Props, type Review } from "../../review/shared.tsx";
import { readConfig, START, type FrameMessage, type PageMessage, type ShareConfig, type ShareMeasure } from "./share-config.ts";

const post = (m: FrameMessage) => {
  if (window.parent !== window) window.parent.postMessage(m, location.origin);
};

export function ShareFrame(props: Props) {
  const [cfg, setCfg] = useState<ShareConfig>(START);
  // The page is static, so ?c= is read here; a layout effect, so the first paint the reader sees has it.
  useLayoutEffect(() => setCfg(readConfig(new URLSearchParams(location.search).get("c"))), []);
  useEffect(() => {
    const on = (e: MessageEvent<PageMessage>) => {
      if (e.origin === location.origin && e.data?.type === "share-config") setCfg(e.data.config);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") post({ type: "share-escape" });
    };
    window.addEventListener("message", on);
    window.addEventListener("keydown", key);
    post({ type: "share-ready" });
    return () => {
      window.removeEventListener("message", on);
      window.removeEventListener("keydown", key);
    };
  }, []);
  // The theme on this frame's <html> only, never kept. An effect, not a layout effect: the header's ThemeSwitch applies
  // the kept choice in its own mount effect, which runs before this one (a child's effects run first).
  useEffect(() => {
    document.documentElement.dataset.theme = cfg.theme;
  }, [cfg.theme]);

  // Northwind reworked in memory (rework.ts): the clauses, their numbers and every reference to them in the run.
  const sample = useMemo(() => rework(props.sample, cfg.layout).sample, [props.sample, cfg.layout]);
  const byId = useMemo(() => new Map(sample.run.results.map((r) => [r.ruleId, r])), [sample]);
  const review = useReview(sample);
  const { items, current } = review;

  // Open the chosen rule, and nothing else. A layout effect, so the page never paints with everything collapsed.
  useLayoutEffect(() => {
    if (current?.ruleId !== cfg.rule) {
      const i = items.findIndex((x) => x.ruleId === cfg.rule);
      if (i >= 0) review.select(i);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cfg.rule, items]);
  // A note opened inside the frame (a pill, or a decision moving on) becomes the open rule, and the Tune card's picker
  // follows; a not-found note has no clause to move, so the order stays. Only a change from a note counts (Dec 21): the
  // notes get a review whose select and decideAndAdvance mark it. Before, loading with ?c= on any rule but the first
  // also counted the rule opened on mount, and the two effects swapped the rule back and forth until React stopped.
  const fromNote = useRef(false);
  const noteReview: typeof review = {
    ...review,
    select: (i) => {
      fromNote.current = true;
      review.select(i);
    },
    decideAndAdvance: (...a) => {
      fromNote.current = true;
      review.decideAndAdvance(...a);
    },
  };
  useEffect(() => {
    if (!fromNote.current) return;
    fromNote.current = false;
    if (current && current.ruleId !== cfg.rule && current.quotes.length) {
      setCfg((c) => ({ ...c, rule: current.ruleId }));
      post({ type: "share-rule", rule: current.ruleId });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.ruleId]);

  // The suggested decision, chosen or not, on the open rule only; a decision the toggle made on an earlier rule goes.
  const applied = useRef<string | null>(null);
  useEffect(() => {
    if (applied.current && applied.current !== cfg.rule) review.decide(applied.current, null);
    applied.current = null;
    const r = byId.get(cfg.rule);
    if (!r?.suggestedRoute) return;
    if (cfg.chosen) {
      review.decide(r.ruleId, { kind: r.suggestedRoute });
      applied.current = r.ruleId;
    } else review.decide(r.ruleId, null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cfg.chosen, cfg.rule]);

  // The handoff, as review-screen.tsx holds it, so the header's pill shows once "Send to counsel" is chosen.
  const [prepared] = useState(() => new Date());
  const h = useMemo(
    () => buildHandoff({ run: sample.run, documents: sample.documents, playbook: props.playbook, vendor: sample.vendor, decisions: review.decisions, prepared }),
    [sample, props.playbook, review.decisions, prepared],
  );
  const [open, setOpen] = useState(false);
  const pill = useRef<HTMLButtonElement | null>(null);
  const sent = Object.values(review.decisions).some((d) => d.kind === "counsel");
  const handoff = useMemo<HandoffState>(() => ({ h, open, setOpen, sent, pill }), [h, open, sent]);

  // The open note's edges in this frame's viewport, sent to the page around it whenever they change.
  const openId = useRef<string | null>(null);
  openId.current = current?.ruleId ?? null;
  useEffect(() => {
    let raf = 0;
    let last = "";
    const tick = () => {
      const id = openId.current;
      const el = id ? document.querySelector<HTMLElement>(`[data-note="${CSS.escape(id)}"] > *`) : null;
      const r = el?.getBoundingClientRect();
      const m: ShareMeasure = { w: window.innerWidth, h: window.innerHeight, open: id, top: r ? r.top : null, bottom: r ? r.bottom : null, ...quoteLine(el) };
      const k = JSON.stringify(m);
      if (k !== last) {
        last = k;
        post({ type: "share-measure", m });
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <HandoffContext.Provider value={handoff}>
      <div className="contents" inert={open || undefined}>
        <ShareMargin {...props} sample={sample} review={noteReview} notFound={cfg.notFound} layout={cfg.layout} />
      </div>
      <HandoffDialog />
    </HandoffContext.Provider>
  );
}

/** Which line of its clause's text the open rule's underline starts on, and whether the open note's title sits on it. */
function quoteLine(note: HTMLElement | null | undefined) {
  const drummond = [...document.fonts].some((f) => f.family.replace(/["']/g, "") === "drummond-variable" && f.status === "loaded");
  const mark = document.querySelector<HTMLElement>("mark[data-primary]");
  const text = mark?.closest<HTMLElement>("[data-clause-text]");
  const first = text?.querySelector<HTMLElement>("[data-at]");
  if (!mark || !text || !first) return { quoteLine: null, titleOnLine: null, drummond };
  const charBox = (el: HTMLElement) => {
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.parentElement?.closest("[data-lead]") || !n.textContent?.trim() ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    const t = walk.nextNode() as Text | null;
    if (!t) return null;
    const i = t.data.search(/\S/);
    const range = document.createRange();
    range.setStart(t, i);
    range.setEnd(t, i + 1);
    return range.getClientRects()[0] ?? null;
  };
  const start = charBox(first);
  const at = charBox(mark);
  const lh = parseFloat(getComputedStyle(first).lineHeight);
  if (!start || !at || !lh) return { quoteLine: null, titleOnLine: null, drummond };
  const line = Math.round((at.top - start.top) / lh) + 1;
  const title = note?.querySelector<HTMLElement>("[data-note-line]");
  const tb = title ? charBox(title) : null;
  const titleOnLine = tb ? Math.abs(tb.top + tb.height / 2 - (at.top + at.height / 2)) <= 1 : null;
  return { quoteLine: line, titleOnLine, drummond };
}

// ---------- Margin, as margin.tsx draws it, without its motion and its scroll to the clause ----------

/** margin.tsx's lineCenter: the middle of the first line of text in `el` from offset `at` on, in viewport pixels. */
function lineCenter(el: HTMLElement, at: number) {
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

/** margin.tsx's textOf: a clause's text as the data has it. */
function textOf(text: HTMLElement) {
  let out = "";
  for (const p of text.querySelectorAll<HTMLElement>("[data-at]")) {
    const lead = p.querySelector("[data-lead]")?.textContent ?? "";
    out = out.padEnd(Number(p.dataset.at), "\n") + (p.textContent ?? "").slice(lead.length);
  }
  return out;
}

/** margin.tsx's targetLine: the line a rule's note sits on. */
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
  const paras = [...text.querySelectorAll<HTMLElement>("[data-at]")];
  const para = paras.filter((p) => Number(p.dataset.at) <= at[0]).pop() ?? paras[0];
  return lineCenter(para, at[0] - Number(para.dataset.at));
}

function ShareMargin({ sample, samples, playbook, review, notFound, layout }: Props & { review: Review; notFound: boolean; layout: string }) {
  const { items, current: r } = review;
  const page = useRef<HTMLElement>(null);
  const content = useRef<HTMLDivElement>(null);
  // Hidden: a rule no clause addresses (its note sits beside the parties line, above the open note).
  const notes = review.pageOrder.filter((x) => notFound || x.state !== "not_found");
  // A rule cited in §1 (the term, at the top) shows the page from its top; any other, its cited words 140px below the
  // top, as the review scrolls to them. After the notes are placed (the layout effect below runs first).
  useEffect(() => {
    const pane = page.current;
    if (!pane) return;
    const q = firstCited(r);
    const to = !r || !q || q.clauseId.startsWith("1.") ? 0 : clauseScrollTarget(pane, r, 140);
    pane.scrollTop = to ?? 0;
  }, [r?.ruleId, layout]); // eslint-disable-line react-hooks/exhaustive-deps
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, []);

  // margin.tsx's place(): each note beside its line, stacked in the page's order, pushed down past the one above.
  useLayoutEffect(() => {
    const box = content.current;
    if (!box) return;
    const byRule = new Map(items.map((x) => [x.ruleId, x]));
    const place = () => {
      const els = [...box.querySelectorAll<HTMLElement>("[data-note]")];
      const wanted = els.map((n) => {
        const own = n.querySelector<HTMLElement>("[data-note-line]");
        const offset = own ? lineCenter(own, 0) - n.getBoundingClientRect().top : 0;
        const line = targetLine(box, byRule.get(n.dataset.note!));
        return line === null ? 0 : line - n.parentElement!.getBoundingClientRect().top - offset;
      });
      let floor = 0;
      els.forEach((n, i) => {
        const top = Math.max(wanted[i], floor);
        n.style.transform = `translateY(${top}px)`;
        floor = top + n.offsetHeight + 6;
      });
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
      <main ref={page} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <AppHeader sample={sample} samples={samples} layout="margin" />
        <div ref={content} className={`relative ${MARGIN_GRID}`}>
          {/* A click on a contract does nothing here: the sidebar's switch would take the frame to the real review. */}
          <div
            className="contents"
            onClickCapture={(e) => {
              if (!(e.target as Element).closest("a")) return;
              e.preventDefault();
              e.stopPropagation();
            }}
          >
            <ContractsNav sample={sample} samples={samples} />
          </div>
          <div className="min-w-0 [--color-hairline:var(--color-note-divider)]">
            <ContractDocument sample={sample} current={r} />
            <div className="h-[40vh]" />
          </div>
          <div className={`relative ${NOTES_CELL}`}>
            {notes.map((x) => (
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
