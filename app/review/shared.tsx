"use client";
// The review's state (useReview) and the pieces Margin and Queue both arrange: contract text, flag detail, decisions.

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { isFlag, locate, nextUndecided, noteOrder, orderResults } from "./note-order.ts";
import { ThemeSwitch } from "./theme-switch.tsx";
import { ContractPicker } from "./contract-picker.tsx";
import { HandoffPill } from "./handoff.tsx";
import { pendingStore, switchContract } from "./contract-switch.ts";
import { DEPENDS_DOT, DEPENDS_DOT_600, DEPENDS_RING, DEPENDS_RING_600, MS_VIEWBOX, STATE_PATHS, STATE_PATHS_600 } from "./icons.ts";
import type { CheckedQuote, Clause, ContractDocument, PipelineOutput, Playbook, PlaybookRule, Route, RuleResult } from "../../lib/pipeline/types.ts";

export interface SampleProps {
  id: string;
  label: string;
  vendor: string;
  kind: "sample" | "public" | "check";
  run: PipelineOutput;
  documents: ContractDocument[];
  ranLabel: string;
  displayTitle?: string;
}

export interface Props {
  sample: SampleProps;
  samples: { id: string; label: string; ranLabel: string; kind: string; title: string; tabletOnly?: boolean }[];
  playbook: Playbook;
}

// ---------- Decisions ----------

export type DecisionKind = Route | "dismiss";
export interface Decision {
  kind: DecisionKind;
  reason?: string;
}

export const DISMISS_REASONS = ["Acceptable for this vendor", "AI misread the clause", "Covered elsewhere in the contract"];

export const DECISION_LABEL: Record<DecisionKind, string> = {
  counsel: "Send to counsel",
  handle: "I’ll handle it",
  dismiss: "Dismiss",
};

// A rule that needs a decision, and where a quote sits in a clause: in note-order.ts with the notes' order (Dec 20).
export { isFlag, locate, orderResults } from "./note-order.ts";

/** A rule's state as a color role: flagged, not found, passed, or passed but depending on a missing document. */
export type StateKind = "flag" | "notfound" | "pass" | "depends";
export function stateKind(r: RuleResult): StateKind {
  if (r.state === "flagged") return "flag";
  if (r.state === "not_found") return "notfound";
  return r.dependsOnMissing.length ? "depends" : "pass";
}

// Literal class names per state, so Tailwind sees them. The roles are in app/globals.css.
export const STATE_INK: Record<StateKind, string> = { flag: "text-flag-ink", notfound: "text-notfound-ink", pass: "text-pass-ink", depends: "text-depends-ink" };
/** The state icons' colors (in dark more intense than the inks, which color text). */
export const STATE_ICON: Record<StateKind, string> = { flag: "text-flag-icon", notfound: "text-notfound-icon", pass: "text-pass-icon", depends: "text-depends-icon" };

/** How a cited quote is marked (Adi's pick, Dec 9): the open rule's quote underlined in the brand orange, its other
 *  quotes with a light dotted underline; no fill (bg-transparent clears the browser's own mark color). */
export function markClass(r: RuleResult | undefined, mark: "primary" | "other") {
  return `bg-transparent text-mark-ink ${mark === "primary" && r ? "cite-primary" : "cite-other"}`;
}

/** What the screen calls a passed rule that depends on a document that wasn't uploaded (Adi, Dec 10: "Partially
 *  Passed", in his casing; "Partially Passed" before). /proto/status tries other words. */
export const DependsLabel = createContext("Partially Passed");

/** A rule's state in words, as the open box's Finding row and Queue's strip say it: the pipeline's label, except for a
 *  passed rule that depends on a missing document (the pipeline says "Partially Passed on Exhibit B (not uploaded)"). */
export function useStateLabel() {
  const depends = useContext(DependsLabel);
  return (r: RuleResult) => (r.state === "passed" && r.dependsOnMissing.length ? depends : r.label);
}


/** The review: the open rule, the decisions and a half-made dismissal. No keyboard shortcuts (Adi asked for
 *  every one to go on Dec 8): Tab and Enter or Space reach every control. Since Dec 10 no rule is open at first
 *  (index -1): the page loads at the top with every note collapsed and nothing underlined, and `close()` collapses
 *  the open note again. */
export function useReview(sample: SampleProps, persistKey?: string) {
  const items = useMemo(() => orderResults(sample.run.results), [sample]);
  /** The notes in the order Margin stacks them (note-order.ts, Dec 20), what a decision in Margin moves on along. */
  const pageOrder = useMemo(() => noteOrder(sample.documents, items), [sample, items]);
  const flags = items.filter(isFlag);
  const [index, setIndex] = useState(-1);
  // A check run from the app keeps its decisions in this browser (Dec 18, lib/checks.ts): read once here (a check is
  // rendered only in the browser, so there's no server render to match), written on every change below.
  const [decisions, setDecisions] = useState<Record<string, Decision>>(() => {
    if (!persistKey || typeof localStorage === "undefined") return {};
    try {
      return JSON.parse(localStorage.getItem(persistKey) ?? "{}") as Record<string, Decision>;
    } catch {
      return {};
    }
  });
  useEffect(() => {
    if (persistKey) localStorage.setItem(persistKey, JSON.stringify(decisions));
  }, [persistKey, decisions]);
  const [dismissing, setDismissing] = useState(false);

  const current: RuleResult | undefined = index >= 0 ? items[index] : undefined;
  const decided = flags.filter((f) => decisions[f.ruleId]).length;

  const select = useCallback(
    (i: number) => {
      if (i < 0 || i >= items.length) return;
      setIndex(i);
      setDismissing(false);
    },
    [items.length],
  );

  /** Collapse the open note: no rule open, nothing underlined. */
  const close = useCallback(() => {
    setIndex(-1);
    setDismissing(false);
  }, []);

  const decide = useCallback((ruleId: string, d: Decision | null) => {
    setDecisions((prev) => {
      const next = { ...prev };
      if (d) next[ruleId] = d;
      else delete next[ruleId];
      return next;
    });
    setDismissing(false);
  }, []);

  /** After a decision, move to the next note that needs one and has none: along the page in Margin (`along: "page"`,
   *  Dec 20: the next below in the notes column, else the first from the top), along `items` in Queue (rule order, as
   *  its carousel and chevrons). With none left, the decided note stays open, as before. */
  const decideAndAdvance = useCallback(
    (ruleId: string, d: Decision, along: "page" | "items" = "items") => {
      const after = { ...decisions, [ruleId]: d };
      decide(ruleId, d);
      const next = nextUndecided(along === "page" ? pageOrder : items, ruleId, after);
      if (next) select(items.indexOf(next));
    },
    [decisions, decide, items, pageOrder, select],
  );

  return {
    items,
    pageOrder,
    flags,
    passed: items.filter((r) => !isFlag(r)),
    index,
    current,
    select,
    close,
    decisions,
    decide,
    decideAndAdvance,
    dismissing,
    setDismissing,
    decided,
  };
}

export type Review = ReturnType<typeof useReview>;

// ---------- Contract text ----------

export function ref(clauseId: string) {
  return /^\d/.test(clauseId) ? `§${clauseId}` : clauseId;
}

export interface Segment {
  text: string;
  mark: null | "primary" | "other";
}

/** Split a clause into plain and highlighted runs for the quotes that cite it. */
export function segments(text: string, quotes: { text: string; mark: "primary" | "other" }[]): Segment[] {
  const spans = quotes
    .map((q) => {
      const at = locate(text, q.text);
      return at ? { s: at[0], e: at[1], mark: q.mark } : null;
    })
    .filter((x): x is { s: number; e: number; mark: "primary" | "other" } => !!x)
    .sort((a, b) => a.s - b.s);
  const out: Segment[] = [];
  let pos = 0;
  for (const sp of spans) {
    if (sp.e <= pos) continue;
    const s = Math.max(sp.s, pos);
    if (s > pos) out.push({ text: text.slice(pos, s), mark: null });
    out.push({ text: text.slice(s, sp.e), mark: sp.mark });
    pos = sp.e;
  }
  if (pos < text.length) out.push({ text: text.slice(pos), mark: null });
  return out;
}

export function quotesIn(r: RuleResult | undefined, file: string, clauseId: string) {
  return (r?.quotes ?? []).filter((q) => q.file === file && q.clauseId === clauseId && q.check === "verified");
}

/** The first clause a result cites, for scrolling. */
export function firstCited(r: RuleResult | undefined): CheckedQuote | undefined {
  return r?.quotes.find((q) => q.role === "primary") ?? r?.quotes[0];
}

export function clauseDomId(file: string, clauseId: string) {
  return `cl-${file.replace(/[^a-z0-9]/gi, "")}-${clauseId.replace(/[^a-z0-9]/gi, "-")}`;
}

/** Where `pane` scrolls to show a rule: its first cited words `offset` below the top (the words, not the clause top:
 *  long clauses run thousands of characters), or the top of the contract for a rule no clause addresses. Null when the
 *  clause isn't on the page. */
export function clauseScrollTarget(pane: HTMLElement, r: RuleResult, offset: number): number | null {
  const q = firstCited(r);
  if (!q) return 0;
  const el = pane.querySelector<HTMLElement>(`#${clauseDomId(q.file, q.clauseId)}`);
  if (!el) return null;
  const mark = el.querySelector<HTMLElement>("mark[data-primary]") ?? el;
  const top = mark.getBoundingClientRect().top - pane.getBoundingClientRect().top + pane.scrollTop - offset;
  return Math.max(0, Math.min(pane.scrollHeight - pane.clientHeight, top));
}

// ---------- Sections (Adi's pick, Dec 10, /proto/sections) ----------

/** A clause with no number (Schematic's and 1Password's Preamble, 1Password's version Note): the contract shows no
 *  label in the number's place, and nothing instead; its italic heading stays (Adi, Dec 10). */
export function unnumbered(c: Clause) {
  return !/\d/.test(c.id);
}

export interface RunInfo {
  /** In a run of two or more consecutive clauses with the same heading. */
  inRun: boolean;
  first: boolean;
  last: boolean;
  /** The run's section number, the clause numbers' shared part before the last dot ("14" for §14.1–§14.26,
   *  "S1-1" for S1-1.1–S1-1.8), or null where they share none. */
  section: string | null;
}

/** Runs: consecutive clauses in one document whose headings are the same, ignoring case and outer white space, two
 *  or more. The contract shows a run's heading once above it, as a section heading ("§14 Definitions"), and each of
 *  its clauses with its § number alone. */
export function clauseRuns(clauses: Clause[]): RunInfo[] {
  const key = (c: Clause) => c.heading.trim().toLowerCase();
  const out: RunInfo[] = clauses.map(() => ({ inRun: false, first: false, last: false, section: null }));
  for (let i = 0; i < clauses.length; ) {
    let j = i;
    while (j + 1 < clauses.length && key(clauses[j + 1]) === key(clauses[i])) j++;
    if (j > i) {
      const prefixes = clauses.slice(i, j + 1).map((c) => (c.id.includes(".") ? c.id.slice(0, c.id.lastIndexOf(".")) : null));
      const section = prefixes.every((x) => x && x === prefixes[0]) ? prefixes[0] : null;
      for (let k = i; k <= j; k++) out[k] = { inRun: true, first: k === i, last: k === j, section };
    }
    i = j + 1;
  }
  return out;
}

/** One clause, with the current rule's quotes highlighted. Each paragraph (the text's "\n\n" breaks) is its own
 *  block, `--para-gap` below the one before (a line, as the blank line was) and `--para-indent` in on its first line,
 *  and carries `data-at`, where it starts in the clause's text, so Margin can find a quote's first line. */
export function ClauseText({ clause, file, current, className = "", lead }: { clause: Clause; file: string; current?: RuleResult; className?: string; lead?: React.ReactNode }) {
  const qs = quotesIn(current, file, clause.id).map((q) => ({ text: q.text, mark: q.role === "primary" ? ("primary" as const) : ("other" as const) }));
  const paras = paragraphs(segments(clause.text, qs));
  return (
    <p data-clause-text className={`break-words ${className}`}>
      {paras.map((p, pi) => (
        <span key={pi} data-at={p.at} className={`block whitespace-pre-line ${pi ? "mt-(--para-gap) indent-(--para-indent)" : ""}`}>
          {/* Words before the clause's own (a run-in § number, /proto/sections); not the clause's text, so not counted. */}
          {!pi && lead && <span data-lead>{lead}</span>}
          {p.segs.map((s, i) =>
            s.mark ? (
              <mark key={i} data-primary={s.mark === "primary" ? "" : undefined} className={markClass(current, s.mark)}>
                <Linked text={s.text} />
              </mark>
            ) : (
              <span key={i}><Linked text={s.text} /></span>
            ),
          )}
        </span>
      ))}
    </p>
  );
}

/** URLs and email addresses in the contract's words, minus trailing punctuation. */
const LINK = /https?:\/\/[^\s<>()"“”]+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;

/** The contract's words with its URLs and emails as links (Adi, Dec 10): blue and underlined (`doc-link`); a web
 *  address opens in a new tab. Only the words change element: the text, and so every offset, stays the same. */
export function Linked({ text }: { text: string }) {
  const out: React.ReactNode[] = [];
  let pos = 0;
  for (const m of text.matchAll(LINK)) {
    const href = m[0].replace(/[.,;:!?'’]+$/, "");
    const at = m.index!;
    if (at > pos) out.push(text.slice(pos, at));
    const web = href.startsWith("http");
    out.push(
      <a key={at} href={web ? href : `mailto:${href}`} className="doc-link" {...(web ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
        {href}
      </a>,
    );
    pos = at + href.length;
  }
  if (!out.length) return text;
  if (pos < text.length) out.push(text.slice(pos));
  return <>{out}</>;
}

/** Split runs at the paragraph breaks ("\n\n" or more), keeping where each paragraph starts in the text. A quote
 *  that spans a break is marked on both sides. */
export function paragraphs(segs: Segment[]) {
  const out: { at: number; segs: Segment[] }[] = [{ at: 0, segs: [] }];
  let pos = 0;
  for (const s of segs) {
    const parts = s.text.split(/(\n\s*\n)/);
    for (let k = 0; k < parts.length; k++) {
      const t = parts[k];
      if (k % 2) out.push({ at: pos + t.length, segs: [] });
      else if (t) out[out.length - 1].segs.push({ text: t, mark: s.mark });
      pos += t.length;
    }
  }
  return out;
}

// ---------- Small pieces ----------


/** A rule's state as a filled Material Symbols Rounded icon in the state's icon color (Dec 10): flag for Flagged,
 *  error for Not found, check_circle for Passed, check_circle_unread for Partially Passed, its ring and check in the
 *  passed color and its dot in the Flagged red; a quote that failed the check takes the flag. It's sized by
 *  --state-icon, in ems, so it follows the text beside it. Weight 400 everywhere but the open box, which asks for 600. Decorative: the words beside it (or the strip button's
 *  label) say the state. `className` recolors the whole icon (Queue's strip, a decided flag). */
export function StateIcon({ r, className = "", weight = 400 }: { r: RuleResult; className?: string; weight?: 400 | 600 }) {
  const needs = r.quotes.some((q) => q.check === "unverified");
  const kind = needs ? "flag" : stateKind(r);
  return (
    <svg aria-hidden viewBox={MS_VIEWBOX} fill="currentColor" className={`size-(--state-icon) shrink-0 ${className || STATE_ICON[kind]}`}>
      {kind === "depends" ? (
        <>
          <path d={weight === 600 ? DEPENDS_RING_600 : DEPENDS_RING} />
          <path d={weight === 600 ? DEPENDS_DOT_600 : DEPENDS_DOT} className={className ? "" : "text-flag-icon"} />
        </>
      ) : (
        <path d={(weight === 600 ? STATE_PATHS_600 : STATE_PATHS)[kind]} />
      )}
    </svg>
  );
}

export function routeReason(r: RuleResult) {
  return r.routeReasons.join(" ");
}

export function clauseCount(docs: ContractDocument[]) {
  return docs.reduce((n, d) => n + d.clauses.length, 0);
}

/** The words that say why a rule found no clause. */
export function notFoundLine(r: RuleResult, docs: ContractDocument[]) {
  return `Searched all ${clauseCount(docs)} clauses. None addresses this rule.`;
}

export function ruleOf(playbook: Playbook, id: string) {
  return playbook.rules.find((r) => r.id === id)!;
}

export const SHORT: Record<string, string> = { northwind: "Northwind", polytomic: "Polytomic", schematic: "Schematic", "1password": "Trelica", greenhouse: "Greenhouse", traceable: "Traceable" };

/** The contracts' heading: the sidebar's, and the phone's contract menu's overline. */
export const CONTRACTS_HEADING = "Contracts";

/** The left sidebar from 1280 wide: the four contracts, replacing the playbook rules. */
/** The contracts a list shows where the tablet-only samples (Greenhouse and Traceable, `tabletOnly`) don't belong: the
 *  sidebar from 1280 and a phone's bar menu (Dec 20). The others, and the open contract if it's tablet-only (a direct
 *  link, or a window widened from tablet), in its own place, so the reader sees where they are and the order holds;
 *  it goes once they pick another. The tablet's header picker lists every sample. */
export function listedBeyondTablet<T extends { id: string; tabletOnly?: boolean }>(samples: T[], openId: string): T[] {
  return samples.filter((s) => !s.tabletOnly || s.id === openId);
}

/** Margin's sidebar from 1280. A plain click on a row (or Enter on it) switches contracts in place (contract-switch.ts;
 *  Adi's pick, Dec 21): the selected card moves to the row at once (the pending row) and glides there while the
 *  contract and notes fade through to the next contract; a modified click, a middle click or a new tab follow the link
 *  as any link does. */
export function ContractsNav({ sample, samples: all }: Pick<Props, "sample" | "samples">) {
  const samples = listedBeyondTablet(all, sample.id);
  const router = useRouter();
  const pending = useSyncExternalStore(pendingStore.subscribe, pendingStore.get, pendingStore.server);
  const chosen = pending ?? sample.id;
  return (
    <nav data-contracts-nav aria-label={CONTRACTS_HEADING} className={`sticky top-[calc(var(--header-h)+var(--header-pad-top))] flex-none self-start py-8 max-xl:hidden ${SIDE_CELL}`}>
      <div className="type-eyebrow text-faint">{CONTRACTS_HEADING}</div>
      <ul className="mt-2 space-y-(--side-item-gap)">
        {samples.map((x) => {
          const here = x.id === chosen;
          return (
            <li key={x.id}>
              <a
                href={`?run=${x.id}`}
                data-contract={x.id}
                aria-current={here ? "page" : undefined}
                onClick={(e) => {
                  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                  e.preventDefault();
                  switchContract(x.id, sample.id, (id) => router.push(`/review?run=${encodeURIComponent(id)}`, { scroll: false }));
                }}
                className={`block rounded-contract border pt-(--side-item-pad) pb-(--side-item-bottom) leading-snug ${here ? "my-(--side-selected-gap) mx-[calc(var(--side-item-x)-var(--side-item-x-selected))] px-(--side-item-x-selected) border-card-edge bg-surface font-medium text-ink shadow-card" : "px-(--side-item-x) border-transparent text-ink-2 hover:text-ink"}`}
              >
                {SHORT[x.id] ?? x.label}
                <span className="mt-(--side-title-gap) block text-(length:--side-title-size) leading-(--side-title-leading) font-normal text-muted">{x.title}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** The ClauseCheck mark: Crossed, Adi's stroked drawing of two rounds crossing (docs/brand/crossed.svg, picked Dec 9;
 *  docs/decisions/2026-12-09-brand.md). The joint and the two side lenses are filled and stroked, the rounds stroked
 *  only, all in currentColor (the brand role in the header), round caps and joins, at a stroke weight of 14 in the
 *  600-unit artboard (drawn at 10). The viewBox is trimmed to the drawing's bounds plus half the stroke, so the mark
 *  has no padding and --logo-mark-size is the drawing's height (17px tall, 24.4px wide). */
const MARK_WEIGHT = 14;
const MARK_PATHS: { d: string; filled: boolean }[] = [
  { filled: false, d: "M300 431.752C280.661 441.064 258.727 446.186 235.614 446.186C154.01 446.186 87.7363 380.768 87.7363 300.217C87.7363 219.667 154.01 154.249 235.614 154.249C317.217 154.249 383.491 219.667 383.491 300.217C383.491 349.339 358.727 392.873 320.991 419.413" },
  { filled: true, d: "M177.358 300.217H237.264C271.698 300.217 299.764 272.513 299.764 238.524V206.63V238.524C299.764 272.513 327.83 300.217 362.264 300.217H422.17H362.264C327.83 300.217 299.764 327.921 299.764 361.91V393.804V361.91C299.764 327.921 271.698 300.217 237.264 300.217H177.358Z" },
  { filled: true, d: "M133.963 406.376C105.425 379.836 87.7363 342.122 87.7363 300.217C87.7363 258.545 105.425 220.831 133.963 194.059C93.1609 232.471 121.227 300.217 177.359 300.217C121.227 300.217 93.1609 368.196 133.963 406.376Z" },
  { filled: true, d: "M466.038 406.376C494.576 379.836 512.264 342.122 512.264 300.217C512.264 258.545 494.576 220.831 466.038 194.059C506.84 232.238 478.774 300.217 422.642 300.217C478.774 300.217 506.84 368.196 466.038 406.376Z" },
  { filled: false, d: "M300 168.683C319.34 159.371 341.274 154.249 364.387 154.249C445.991 154.249 512.265 219.667 512.265 300.217C512.265 380.768 445.991 446.186 364.387 446.186C282.783 446.186 216.51 380.768 216.51 300.217C216.51 251.328 240.802 208.027 278.302 181.487" },
];
export function BrandMark({ className = "" }: { className?: string }) {
  return (
    // overflow-visible (Dec 13): the viewBox is the drawing plus half the stroke exactly, so the rings' outer edges
    // touch its top and bottom, and Safari snaps an svg's own clip to whole device pixels: at 3x (iPhone) the last
    // device-pixel row of the stroke was cut, flattening the rings' bottom curves. Nothing is drawn past the viewBox but
    // the stroke's own edge, so letting it paint changes only those pixels.
    <svg aria-hidden viewBox="80.736 147.249 438.529 305.937" className={`h-(--logo-mark-size) w-auto shrink-0 overflow-visible ${className}`}>
      {MARK_PATHS.map((p) => (
        <path key={p.d} d={p.d} fill={p.filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth={MARK_WEIGHT} strokeMiterlimit={10} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </svg>
  );
}

/** Margin's row: one grid for the header and the page, so the header's lockup and switch line up with the page's
 *  columns at every width. From 1280: three tracks, the contract in the middle at most --col-contract wide and the
 *  two outer tracks sharing what's left (each at least its column plus its gap), so on a wide screen the contract's
 *  center is the page's; the sidebar sits at the inner edge of the left track and the notes at the inner edge of the
 *  right one. Below 1280 the sidebar is hidden and the contract and notes are two tracks: the notes 340 at every
 *  tablet width (Adi's pick, Dec 10, /proto/tablet; 280 under 1024 before), the contract the rest, centred in the page
 *  from 1024 (where it stops at 640) and filling it below. */
export const MARGIN_GRID =
  "grid px-6 grid-cols-[minmax(0,1fr)_340px] gap-x-(--col-gap-notes-md) lg:grid-cols-[minmax(0,640px)_340px] lg:gap-x-(--col-gap-notes) lg:justify-center xl:grid-cols-[minmax(calc(var(--col-side)_+_var(--col-gap-side)),1fr)_minmax(0,var(--col-contract))_minmax(calc(var(--col-notes-min)_+_var(--col-gap-notes)),1fr)] xl:gap-x-0";
/** Where the sidebar (and, in the header, the lockup) sits in Margin's left track from 1280. */
export const SIDE_CELL = "xl:mr-(--col-gap-side) xl:w-(--col-side) xl:justify-self-end";
/** Where the notes (and, in the header, the switch) sit in Margin's right track from 1280: at its inner edge, 352 wide
 *  where the track has room, else the track less its gap (336 at its narrowest, Dec 10). */
export const NOTES_CELL = "xl:ml-(--col-gap-notes) xl:w-[min(var(--col-notes),calc(100%-var(--col-gap-notes)))] xl:justify-self-start";

/** The lockup, a link home: 44px tall on a phone's touch screen; from 744 it's its own height, tapped at 44 (tap-area). */
export function Lockup() {
  return (
    <a href="/" aria-label="ClauseCheck home" className="flex flex-none items-center gap-(--logo-gap) text-ink tap-area [--tap-x:0px] max-md:pointer-coarse:min-h-11 max-md:pointer-coarse:min-w-11">
      <BrandMark className="text-brand" />
      <span className="type-wordmark">ClauseCheck</span>
    </a>
  );
}

/** The app header (Dec 10): the lockup and the theme switch, nothing else, except that where there's no sidebar
 *  (744 to 1279; on a phone it's in the bottom bar since Dec 11) the contract picker (contract-picker.tsx) sits left of the switch, since it's the only way to change
 *  contracts there (a native select after the lockup until Dec 10). It sits at
 *  the top of the view's scroll area (sticky), so it shares the page's width, scrollbar or not. In Margin it's laid
 *  out on Margin's grid: the lockup's left edge on the "Contracts" heading's from 1280 and on the contract's below,
 *  the switch's right edge on the notes'. In Queue it's on Queue's page padding. It's a glass bar (.app-bar in
 *  globals.css): what scrolls under it blends into a blur. */
/** For /proto pages only (Dec 21, /proto/picker-menu): true holds the header's contract picker's menu open as a preview
 *  (ContractPicker's `preview`). Production never provides it, so it's false there. */
export const PickerPreview = createContext(false);

export function AppHeader({ sample, samples, layout }: Pick<Props, "sample" | "samples"> & { layout: "margin" | "queue" }) {
  const bar = "app-bar sticky top-0 z-30";
  const pickerPreview = useContext(PickerPreview);
  if (layout === "queue") {
    // On a phone (Dec 11, branch mobile): the lockup and the theme switch only, on the page's own ground (no glass, no
    // fade, no edge: nothing scrolls under it). The contract picker is in the bottom bar (queue.tsx).
    return (
      <header className="flex-none bg-page pt-[calc(env(safe-area-inset-top,0px)+var(--header-pad-top))]">
        <div className="flex h-(--header-h) items-center justify-between gap-2 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))]">
          <Lockup />
          {/* The handoff's pill (handoff.tsx) beside the switch. */}
          <div className="flex items-center gap-2">
            <HandoffPill />
            <ThemeSwitch />
          </div>
        </div>
      </header>
    );
  }
  return (
    <header className={`${bar} pt-(--header-pad-top)`}>
      <div className={`${MARGIN_GRID} h-(--header-h) items-center`}>
        <div className={`flex min-w-0 items-center gap-3 ${SIDE_CELL}`}>
          <Lockup />
        </div>
        <div className="max-xl:hidden" />
        {/* Below 1280 (no sidebar) the contract picker sits left of the switch, at the notes' right edge. From 744 to 1279
            the group is as wide as what it holds (the handoff's pill, the picker, the switch), reaching left past the notes'
            340px into the contract's empty header, so the picker keeps its width (Dec 15). */}
        <div className={`flex items-center justify-end gap-2 ${NOTES_CELL} max-xl:w-max max-xl:justify-self-end`}>
          {/* The handoff's pill (handoff.tsx): left of the picker from 744 to 1279, left of the switch from 1280. */}
          <HandoffPill />
          <ContractPicker sample={sample} samples={samples} className="xl:hidden" preview={pickerPreview} />
          <ThemeSwitch />
        </div>
      </div>
    </header>
  );
}

// ---------- Flag detail atoms (the flag box, flag-box.tsx, arranges them) ----------

/** `size="body"` in a box row, at the box's body size like every other row's text (Dec 10); small elsewhere. */
export function QuoteCheck({ q, size = "small" }: { q: CheckedQuote; size?: "small" | "body" }) {
  const t = size === "small" ? "type-small" : "";
  return q.check === "verified" ? (
    <span className={`inline-flex items-center gap-1 ${t} text-verified`}>
      <svg aria-hidden width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 6 9 17l-5-5" />
      </svg>
      Matches the contract word for word
    </span>
  ) : (
    // A failed quote is in the flag's ink, the color of its "Needs your judgment" label (Adi, Dec 12; was error).
    <span className={`inline-flex items-center gap-1 ${t} text-flag-ink`}>Not found word for word in {ref(q.clauseId)}{q.failure ? `: ${q.failure}` : ""}</span>
  );
}

/** The right edge of every note in Margin's notes column: down on a collapsed note, up on the open one (Adi's pick,
 *  Dec 8, in place of the tags). Opening a note swaps one element for another, so the flip is a short rotation played
 *  when the chevron mounts (globals.css: 180ms ease-out; none under reduced motion, none on the page's first paint).
 *  It says nothing a reader needs, so it's hidden from assistive technology; the note's own button says it opens. */
export function Chevron({ up }: { up: boolean }) {
  return (
    <svg aria-hidden data-chevron={up ? "up" : "down"} className="chevron size-4 shrink-0 text-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

/** A long clause shown as a window around its highlights, so a 7,000-character definition stays readable. */
export function Excerpt({ clause, file, r }: { clause: Clause; file: string; r: RuleResult }) {
  const qs = quotesIn(r, file, clause.id).map((q) => ({ text: q.text, mark: q.role === "primary" ? ("primary" as const) : ("other" as const) }));
  const segs = segments(clause.text, qs);
  const PAD = 260;
  if (clause.text.length < 900 || !segs.some((s) => s.mark)) return <ClauseText clause={clause} file={file} current={r} className="type-clause text-doc-text" />;
  return (
    <p className="whitespace-pre-line break-words type-clause text-doc-text">
      {segs.map((s, i) => {
        if (s.mark) return <mark key={i} className={markClass(r, s.mark)}><Linked text={s.text} /></mark>;
        const first = i === 0, last = i === segs.length - 1;
        let t = s.text;
        if (first && t.length > PAD) t = "… " + t.slice(-PAD).replace(/^\S*\s/, "");
        else if (last && t.length > PAD) t = t.slice(0, PAD).replace(/\s\S*$/, "") + " …";
        else if (!first && !last && t.length > PAD * 2) t = t.slice(0, PAD).replace(/\s\S*$/, "") + " … " + t.slice(-PAD).replace(/^\S*\s/, "");
        return <span key={i}><Linked text={t} /></span>;
      })}
    </p>
  );
}

/** The app's frame: the visible height (dvh, not vh). */
export const SHELL = "flex h-dvh min-h-[420px] flex-col type-ui";

/** Bottom padding for a bar pinned at the bottom edge, clear of the home indicator. */
export const SAFE_BOTTOM = "pb-[max(0.75rem,env(safe-area-inset-bottom,0px))]";

/** Queue's frame on a phone (Dec 11): exactly the visible height, and the page itself never scrolls; only the note's
 *  content does. No minimum height, so a phone held sideways doesn't scroll the page either. */
export const PHONE_SHELL = "flex h-dvh flex-col overflow-hidden type-ui";
