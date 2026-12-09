"use client";
// The review's state (useReview) and the pieces Margin and Queue both arrange: contract text, flag detail, decisions.

import { useCallback, useEffect, useMemo, useState } from "react";
import { normalize } from "../../lib/pipeline/quote-check.ts";
import type { CheckedQuote, Clause, ContractDocument, PipelineOutput, Playbook, PlaybookRule, Route, RuleResult } from "../../lib/pipeline/types.ts";

export interface SampleProps {
  id: string;
  label: string;
  vendor: string;
  kind: "sample" | "public";
  run: PipelineOutput;
  documents: ContractDocument[];
  ranLabel: string;
}

export interface Props {
  sample: SampleProps;
  samples: { id: string; label: string; ranLabel: string; kind: string; title: string }[];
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

export function isFlag(r: RuleResult) {
  return r.state !== "passed";
}

/** A rule's state as a color role: flagged, not found, passed, or passed but depending on a missing document. */
export type StateKind = "flag" | "notfound" | "pass" | "depends";
export function stateKind(r: RuleResult): StateKind {
  if (r.state === "flagged") return "flag";
  if (r.state === "not_found") return "notfound";
  return r.dependsOnMissing.length ? "depends" : "pass";
}

// Literal class names per state, so Tailwind sees them. The roles are in app/globals.css.
export const STATE_INK: Record<StateKind, string> = { flag: "text-flag-ink", notfound: "text-notfound-ink", pass: "text-pass-ink", depends: "text-depends-ink" };
const MARK_PRIMARY: Record<StateKind, string> = { flag: "bg-mark-strong", notfound: "bg-mark-strong", pass: "bg-mark-pass", depends: "bg-mark-depends" };

/** The highlight on a cited quote: the primary one takes the rule's state, the others share one color. */
export function markClass(r: RuleResult | undefined, mark: "primary" | "other") {
  return `rounded-[2px] px-[1px] text-mark-ink box-decoration-clone ${mark === "primary" && r ? MARK_PRIMARY[stateKind(r)] : "bg-mark"}`;
}

/** Flags first (rule order), then passed rules. */
export function orderResults(results: RuleResult[]) {
  const byNum = (a: RuleResult, b: RuleResult) => Number(a.ruleId.slice(1)) - Number(b.ruleId.slice(1));
  return [...results.filter(isFlag).sort(byNum), ...results.filter((r) => !isFlag(r)).sort(byNum)];
}

/** The review: the open rule, the decisions and a half-made dismissal. No keyboard shortcuts (Adi asked for
 *  every one to go on Dec 8): Tab and Enter or Space reach every control. */
export function useReview(sample: SampleProps) {
  const items = useMemo(() => orderResults(sample.run.results), [sample]);
  const flags = items.filter(isFlag);
  const [index, setIndex] = useState(0);
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [dismissing, setDismissing] = useState(false);

  const current = items[index];
  const decided = flags.filter((f) => decisions[f.ruleId]).length;

  const select = useCallback(
    (i: number) => {
      if (i < 0 || i >= items.length) return;
      setIndex(i);
      setDismissing(false);
    },
    [items.length],
  );

  const decide = useCallback((ruleId: string, d: Decision | null) => {
    setDecisions((prev) => {
      const next = { ...prev };
      if (d) next[ruleId] = d;
      else delete next[ruleId];
      return next;
    });
    setDismissing(false);
  }, []);

  /** After a decision, move to the next flag with no decision, if any. */
  const advance = useCallback(
    (fromRule: string, after: Record<string, Decision>) => {
      const start = items.findIndex((r) => r.ruleId === fromRule);
      for (let k = 1; k <= items.length; k++) {
        const j = (start + k) % items.length;
        if (isFlag(items[j]) && !after[items[j].ruleId]) return select(j);
      }
    },
    [items, select],
  );

  const decideAndAdvance = useCallback(
    (ruleId: string, d: Decision) => {
      const after = { ...decisions, [ruleId]: d };
      decide(ruleId, d);
      advance(ruleId, after);
    },
    [decisions, decide, advance],
  );

  return {
    items,
    flags,
    passed: items.filter((r) => !isFlag(r)),
    index,
    current,
    select,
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

/** Where `quote` sits in `text`, in original characters, ignoring what the quote check ignores. */
export function locate(text: string, quote: string): [number, number] | null {
  const direct = text.indexOf(quote);
  if (direct >= 0) return [direct, direct + quote.length];
  const s = normalize(text);
  const q = normalize(quote).text;
  const at = s.text.indexOf(q);
  if (at < 0 || !q) return null;
  return [s.map[at], s.map[at + q.length - 1] + 1];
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

/** `when` reruns the scroll, e.g. when a pane that was hidden on a phone is shown. */
export function useScrollToClause(container: React.RefObject<HTMLElement | null>, r: RuleResult | undefined, offset = 96, when?: unknown) {
  useEffect(() => {
    const q = firstCited(r);
    const pane = container.current;
    if (!pane) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!q) {
      pane.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
      return;
    }
    const el = pane.querySelector<HTMLElement>(`#${clauseDomId(q.file, q.clauseId)}`);
    if (!el) return;
    // Put the highlighted words, not the clause top, in view: long clauses run thousands of characters.
    const mark = el.querySelector<HTMLElement>("mark[data-primary]") ?? el;
    const top = mark.getBoundingClientRect().top - pane.getBoundingClientRect().top + pane.scrollTop - offset;
    pane.scrollTo({ top: Math.max(0, top), behavior: reduce ? "auto" : "smooth" });
  }, [r, container, offset, when]);
}

/** One clause, with the current rule's quotes highlighted. */
export function ClauseText({ clause, file, current, className = "" }: { clause: Clause; file: string; current?: RuleResult; className?: string }) {
  const qs = quotesIn(current, file, clause.id).map((q) => ({ text: q.text, mark: q.role === "primary" ? ("primary" as const) : ("other" as const) }));
  const segs = segments(clause.text, qs);
  return (
    <p className={`whitespace-pre-line break-words ${className}`}>
      {segs.map((s, i) =>
        s.mark ? (
          <mark
            key={i}
            data-primary={s.mark === "primary" ? "" : undefined}
            className={markClass(current, s.mark)}
          >
            {s.text}
          </mark>
        ) : (
          <span key={i}>{s.text}</span>
        ),
      )}
    </p>
  );
}

// ---------- Small pieces ----------


/** A dot for the state: flag, not found, passed, needs judgment. */
export function StateDot({ r }: { r: RuleResult }) {
  const needs = r.quotes.some((q) => q.check === "unverified");
  const cls = needs
    ? "border-2 border-flag"
    : { flag: "bg-flag", notfound: "border-2 border-notfound", pass: "bg-pass", depends: "border-2 border-depends" }[stateKind(r)];
  return <span aria-hidden className={`inline-block size-2 shrink-0 rounded-full ${cls}`} />;
}

export function routeReason(r: RuleResult) {
  return r.routeReasons.join(" ");
}

/** The missing documents line, plain text, per the brief. */
export function MissingDocs({ run, className = "" }: { run: PipelineOutput; className?: string }) {
  if (!run.missingDocuments.length) return null;
  return (
    <p className={`text-muted ${className}`}>
      <span className="font-medium text-ink-2">Referenced, not uploaded:</span>{" "}
      {run.missingDocuments.map((m, i) => (
        <span key={m.name}>
          {i > 0 && " · "}
          {m.name} <span className="text-faint">({m.mentionedIn.slice(0, 3).map((x) => ref(x.clauseId)).join(", ")}{m.mentionedIn.length > 3 ? ", …" : ""})</span>
        </span>
      ))}
    </p>
  );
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

/** The run switcher in the app header: the saved runs the screen reads. */
export function RunSwitch({ sample, samples }: Pick<Props, "sample" | "samples">) {
  return (
    <label className="flex min-w-0 flex-1 items-center gap-2 text-muted lg:max-w-[420px]">
      <span className="sr-only">Contract</span>
      <select
        value={sample.id}
        onChange={(e) => {
          const url = new URL(location.href);
          url.searchParams.set("run", e.target.value);
          location.href = url.toString();
        }}
        className="h-8 w-full min-w-0 truncate rounded-md border border-line bg-surface px-2 text-base text-ink hover:border-line-2 pointer-fine:text-[13px] pointer-coarse:h-11"
      >
        {samples.map((s) => (
          <option key={s.id} value={s.id}>
            {s.kind === "sample" ? `${s.label} · saved run ${s.ranLabel}` : `${s.label} · run 1, ${s.ranLabel}`}
          </option>
        ))}
      </select>
    </label>
  );
}

const SHORT: Record<string, string> = { northwind: "Northwind", polytomic: "Polytomic", schematic: "Schematic", "1password": "1Password" };

/** The left sidebar from 1280 wide: the four contracts, replacing the playbook rules. */
export function ContractsNav({ sample, samples }: Pick<Props, "sample" | "samples">) {
  return (
    <nav aria-label="Contracts" className="sticky top-0 w-(--col-side) flex-none self-start py-8 max-xl:hidden xl:mr-(--col-gap-side) xl:justify-self-end">
      <div className="type-eyebrow text-faint">Contracts</div>
      <ul className="mt-2 space-y-(--side-item-gap)">
        {samples.map((x) => {
          const here = x.id === sample.id;
          return (
            <li key={x.id}>
              <a
                href={`?run=${x.id}`}
                aria-current={here ? "page" : undefined}
                className={`block rounded-contract border pt-(--side-item-pad) pb-(--side-item-bottom) leading-snug pointer-coarse:min-h-11 ${here ? "mx-[calc(var(--side-item-x)-var(--side-item-x-selected))] px-(--side-item-x-selected) border-card-edge bg-surface font-medium text-ink shadow-card" : "px-(--side-item-x) border-transparent text-ink-2 hover:text-ink"}`}
              >
                {SHORT[x.id] ?? x.label}
                <span className="block type-small font-normal text-muted">{x.title}</span>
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
 *  has no padding and --logo-mark-size is the drawing's height (18px tall, 25.8px wide). */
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
    <svg aria-hidden viewBox="80.736 147.249 438.529 305.937" className={`h-(--logo-mark-size) w-auto shrink-0 ${className}`}>
      {MARK_PATHS.map((p) => (
        <path key={p.d} d={p.d} fill={p.filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth={MARK_WEIGHT} strokeMiterlimit={10} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </svg>
  );
}

/** The app header. With `sidebar` (Margin), the contract switch hides from 1280 up, where the sidebar lists the contracts. */
export function AppHeader({ sample, samples, review, sidebar = false }: Pick<Props, "sample" | "samples"> & { review: Review; sidebar?: boolean }) {
  const total = review.flags.length;
  return (
    <header className="flex min-h-12 flex-none items-center gap-2 border-b border-line bg-surface py-1.5 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] pt-[max(0.375rem,env(safe-area-inset-top))] md:gap-3 md:pl-4 md:pr-4">
      <a href="/" aria-label="ClauseCheck home" className="flex flex-none items-center gap-(--logo-gap) text-ink pointer-coarse:min-h-11 pointer-coarse:min-w-11">
        <BrandMark className="text-brand" />
        <span className="type-wordmark">ClauseCheck</span>
      </a>
      <div className={`flex min-w-0 flex-1 items-center gap-2 md:gap-3 ${sidebar ? "xl:hidden" : ""}`}>
        <span className="text-line-2 max-md:hidden">/</span>
        <RunSwitch sample={sample} samples={samples} />
      </div>
      <div className="flex-1 max-lg:hidden" />
      <span className="text-muted max-lg:hidden">Playbook: SaaS vendor · 10 rules</span>
      <div className="flex flex-none items-center gap-2">
        <div className="h-1 w-24 overflow-hidden rounded-full bg-line max-lg:hidden">
          <div className="h-full origin-left rounded-full bg-progress transition-transform duration-200 ease-out motion-reduce:transition-none" style={{ transform: `scaleX(${review.decided / Math.max(total, 1)})` }} />
        </div>
        <span className="text-muted tabular-nums">
          {review.decided}<span className="max-md:hidden"> of </span><span className="md:hidden">/</span>{total}<span className="max-md:hidden"> flags decided</span>
          <span className="sr-only md:hidden"> flags decided</span>
        </span>
      </div>
    </header>
  );
}

// ---------- Flag detail atoms (the flag box, flag-box.tsx, arranges them) ----------

export function QuoteCheck({ q }: { q: CheckedQuote }) {
  return q.check === "verified" ? (
    <span className="inline-flex items-center gap-1 type-small text-verified">
      <svg aria-hidden width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 6 9 17l-5-5" />
      </svg>
      Matches the contract word for word
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 type-small text-error">Not found word for word in {ref(q.clauseId)}{q.failure ? `: ${q.failure}` : ""}</span>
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
        if (s.mark) return <mark key={i} className={markClass(r, s.mark)}>{s.text}</mark>;
        const first = i === 0, last = i === segs.length - 1;
        let t = s.text;
        if (first && t.length > PAD) t = "… " + t.slice(-PAD).replace(/^\S*\s/, "");
        else if (last && t.length > PAD) t = t.slice(0, PAD).replace(/\s\S*$/, "") + " …";
        else if (!first && !last && t.length > PAD * 2) t = t.slice(0, PAD).replace(/\s\S*$/, "") + " … " + t.slice(-PAD).replace(/^\S*\s/, "");
        return <span key={i}>{t}</span>;
      })}
    </p>
  );
}

/** Previous and next rule, 44px each. */
export function PrevNext({ review, className = "" }: { review: Review; className?: string }) {
  const btn = "inline-flex size-11 items-center justify-center rounded-md text-ink-2 active:bg-sunken disabled:text-line-2 hover:text-ink";
  const chevron = (d: string) => (
    <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
  );
  return (
    <div className={`flex flex-none items-center ${className}`}>
      <button type="button" aria-label="Previous rule" disabled={review.index === 0} onClick={() => review.select(review.index - 1)} className={btn}>{chevron("m15 18-6-6 6-6")}</button>
      <button type="button" aria-label="Next rule" disabled={review.index === review.items.length - 1} onClick={() => review.select(review.index + 1)} className={btn}>{chevron("m9 18 6-6-6-6")}</button>
    </div>
  );
}

/** The app's frame: the visible height (dvh, not vh). */
export const SHELL = "flex h-dvh min-h-[420px] flex-col type-ui";

/** Bottom padding for a bar pinned at the bottom edge, clear of the home indicator. */
export const SAFE_BOTTOM = "pb-[max(0.75rem,env(safe-area-inset-bottom,0px))]";
