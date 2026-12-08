"use client";
// The review's state (useReview) and the pieces Margin and Queue both arrange: contract text, flag detail, decisions.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  samples: { id: string; label: string; ranLabel: string; kind: string }[];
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
export const NOTE_EDGE: Record<StateKind, string> = { flag: "border-note-flag", notfound: "border-note-notfound", pass: "border-note-pass", depends: "border-note-depends" };
export const NOTE_TICK: Record<StateKind, string> = { flag: "bg-note-flag", notfound: "bg-note-notfound", pass: "bg-note-pass", depends: "bg-note-depends" };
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

export function useReview(sample: SampleProps) {
  const items = useMemo(() => orderResults(sample.run.results), [sample]);
  const flags = items.filter(isFlag);
  const [index, setIndex] = useState(0);
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [explain, setExplain] = useState(false);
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

  const accept = useCallback(() => {
    if (!current || !current.suggestedRoute) return;
    decideAndAdvance(current.ruleId, { kind: current.suggestedRoute });
  }, [current, decideAndAdvance]);

  // Keyboard: J/K move, A accepts the suggestion, D dismisses (then 1–3 for the reason), E explains.
  // Registered on document; while a dismissal is open, 1–3 pick its reason.
  const stateRef = useRef({ index, current, dismissing, items });
  stateRef.current = { index, current, dismissing, items };
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const s = stateRef.current;
      const k = e.key.toLowerCase();
      if (s.dismissing) {
        const n = parseInt(e.key, 10);
        if (n >= 1 && n <= DISMISS_REASONS.length && s.current) {
          e.stopPropagation();
          decideAndAdvance(s.current.ruleId, { kind: "dismiss", reason: DISMISS_REASONS[n - 1] });
          return;
        }
        if (e.key === "Escape") {
          setDismissing(false);
          return;
        }
      }
      if (k === "j") select(Math.min(s.index + 1, s.items.length - 1));
      else if (k === "k") select(Math.max(s.index - 1, 0));
      else if (k === "a") accept();
      else if (k === "d" && s.current && isFlag(s.current)) setDismissing((v) => !v);
      else if (k === "e") setExplain((v) => !v);
      else return;
      e.preventDefault();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [select, accept, decideAndAdvance]);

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
    accept,
    explain,
    setExplain,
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

/** A key hint. `on` names the filled button it sits on, so it takes that button's text color. */
export function Kbd({ children, on }: { children: React.ReactNode; on?: "suggest" | "decided" }) {
  return (
    <kbd
      className={`inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[4px] px-1 type-kbd leading-none ${
        on === "suggest" ? "bg-suggest-fg/15 text-suggest-fg" : on === "decided" ? "bg-decided-fg/15 text-decided-fg" : "border border-line-2 bg-surface text-muted"
      }`}
    >
      {children}
    </kbd>
  );
}

export function Tag({ tag }: { tag: PlaybookRule["tag"] }) {
  return tag === "Required" ? (
    <span className="rounded-[4px] bg-required-bg px-1.5 py-[1px] type-tag font-semibold text-required-fg">Required</span>
  ) : (
    <span className="rounded-[4px] border border-line-2 px-1.5 type-tag font-semibold text-ink-2">Preferred</span>
  );
}

export function Bars({ band }: { band: "High" | "Medium" | "Low" }) {
  const n = band === "High" ? 3 : band === "Medium" ? 2 : 1;
  return (
    <span className="inline-flex items-end gap-[2px]" aria-hidden>
      {[0, 1, 2].map((i) => (
        <span key={i} className={`block w-[4px] rounded-[1px] ${i < n ? "bg-conf-on" : "bg-conf-off"}`} style={{ height: 6 + i * 3 }} />
      ))}
    </span>
  );
}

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

export function AppHeader({ sample, samples, review }: Pick<Props, "sample" | "samples"> & { review: Review }) {
  const total = review.flags.length;
  return (
    <header className="flex min-h-12 flex-none items-center gap-2 border-b border-line bg-surface py-1.5 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] pt-[max(0.375rem,env(safe-area-inset-top))] md:gap-3 md:pl-4 md:pr-4">
      <a href="/" aria-label="ClauseCheck home" className="flex flex-none items-center gap-2 text-[14px] font-[650] text-ink pointer-coarse:min-h-11 pointer-coarse:min-w-11">
        <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
          <path d="M14 3v6h6" />
          <path d="m9 15 2 2 4-4" />
        </svg>
        <span className="max-sm:sr-only">ClauseCheck</span>
      </a>
      <span className="text-line-2 max-md:hidden">/</span>
      <RunSwitch sample={sample} samples={samples} />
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

// ---------- Flag detail atoms (Margin and Queue each arrange them their own way) ----------

export function Confidence({ r, compact = false }: { r: RuleResult; compact?: boolean }) {
  const needs = r.quotes.some((q) => q.check === "unverified");
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <Bars band={r.confidence.band} />
        <span className="font-semibold">
          {r.confidence.band} confidence <span className="font-normal text-muted tabular-nums">· {r.confidence.score}%</span>
        </span>
        {needs && <span className="rounded-[4px] bg-error-wash px-1.5 py-[1px] type-tag font-semibold text-error">Needs your judgment</span>}
      </div>
      {!compact && <p className="mt-1 text-pretty text-ink-2">{r.confidence.basis}</p>}
    </div>
  );
}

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

/** Explain: only what the contract or the playbook supports. */
export function ExplainBody({ r, rule }: { r: RuleResult; rule: PlaybookRule }) {
  const could = r.missingDocumentChecks.filter((m) => m.couldChange);
  return (
    <div className="space-y-3">
      <p className="text-pretty">{r.explain}</p>
      <div>
        <div className="type-eyebrow text-faint">Playbook rule</div>
        <p className="mt-0.5 text-ink-2">{rule.text}</p>
      </div>
      {r.standardFix && r.state !== "passed" && (
        <div>
          <div className="type-eyebrow text-faint">Standard fix, from the playbook</div>
          <p className="mt-0.5 border-l-2 border-line-2 pl-2.5 text-ink-2">{r.standardFix}</p>
        </div>
      )}
      {could.length > 0 && (
        <div>
          <div className="type-eyebrow text-faint">Missing documents that could change this</div>
          <ul className="mt-0.5 space-y-1 text-ink-2">
            {could.map((m) => (
              <li key={m.document}>
                <span className="font-medium text-ink">{m.document}.</span> {m.reason}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** The three decisions, the suggested one marked with its reason. */
/** `bar` is the phone layout: the reason clamped to two lines, buttons sharing the width at 44px. */
export function Decisions({ r, review, layout = "stack" }: { r: RuleResult; review: Review; layout?: "stack" | "bar" }) {
  const d = review.decisions[r.ruleId];
  const suggested = r.suggestedRoute;
  const kinds: DecisionKind[] = ["counsel", "handle", "dismiss"];
  const bar = layout === "bar";
  const h = bar ? "h-11 text-[14px]" : "h-9 pointer-coarse:h-11";

  if (review.dismissing && review.current?.ruleId === r.ruleId) {
    return (
      <div className="space-y-1.5">
        <div className="font-semibold">Why dismiss this flag?</div>
        {DISMISS_REASONS.map((reason, i) => (
          <button
            key={reason}
            type="button"
            onClick={() => review.decideAndAdvance(r.ruleId, { kind: "dismiss", reason })}
            className={`flex w-full items-center gap-2 rounded-md border border-btn-border bg-btn-bg px-3 text-left hover:border-btn-border-hover active:bg-sunken ${h}`}
          >
            <Kbd>{i + 1}</Kbd>
            {reason}
          </button>
        ))}
        <button type="button" onClick={() => review.setDismissing(false)} className="h-8 px-1 text-muted hover:text-ink pointer-coarse:h-11">
          Cancel <Kbd>Esc</Kbd>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {suggested && !d && (
        <p className={`text-pretty text-ink-2 ${bar ? "line-clamp-2 type-small leading-snug" : ""}`}>
          <span className="font-semibold text-ink">Suggested: {DECISION_LABEL[suggested]}.</span> {routeReason(r)}
        </p>
      )}
      {d && (
        <div className={`flex items-center justify-between gap-3 rounded-md bg-sunken px-3 py-2 ${bar ? "type-small leading-snug" : ""}`}>
          <span>
            <span className="font-semibold">{DECISION_LABEL[d.kind]}</span>
            {d.reason ? `: ${d.reason}` : ""}
            <span className="text-muted">{d.kind === suggested ? " · confirmed suggestion" : suggested ? ` · overrides the suggestion (${DECISION_LABEL[suggested]})` : ""}</span>
          </span>
          <button type="button" onClick={() => review.decide(r.ruleId, null)} className="-my-1 shrink-0 px-1 font-medium text-ink underline underline-offset-2 pointer-coarse:-my-3 pointer-coarse:min-h-11 pointer-coarse:px-2">
            Undo
          </button>
        </div>
      )}
      <div className={bar ? "flex gap-1.5" : "flex flex-wrap gap-1.5"}>
        {kinds.map((k) => {
          const isSuggested = k === suggested;
          const chosen = d?.kind === k;
          return (
            <button
              key={k}
              type="button"
              aria-pressed={chosen}
              onClick={() => (k === "dismiss" ? review.setDismissing(true) : review.decideAndAdvance(r.ruleId, { kind: k }))}
              className={`inline-flex items-center justify-center gap-2 rounded-md border type-button whitespace-nowrap transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.97] ${bar ? "flex-auto px-2" : "px-3"} ${h} ${
                chosen
                  ? "border-decided-bg bg-decided-bg text-decided-fg"
                  : isSuggested && !d
                    ? "border-suggest-border bg-suggest-bg text-suggest-fg hover:bg-suggest-hover"
                    : "border-btn-border bg-btn-bg text-ink hover:border-btn-border-hover"
              }`}
            >
              {DECISION_LABEL[k]}
              {isSuggested && !d && <Kbd on="suggest">A</Kbd>}
              {k === "dismiss" && <Kbd on={chosen ? "decided" : undefined}>D</Kbd>}
            </button>
          );
        })}
      </div>
      {!r.standardFix && !bar && <p className="type-small text-muted">No standard fix in the playbook for this rule.</p>}
    </div>
  );
}

export function KeyHints({ className = "" }: { className?: string }) {
  return (
    <div data-keyhints className={`flex flex-wrap items-center gap-x-3 gap-y-1 type-small text-muted ${className}`}>
      <span className="inline-flex items-center gap-1"><Kbd>J</Kbd><Kbd>K</Kbd> move</span>
      <span className="inline-flex items-center gap-1"><Kbd>A</Kbd> accept suggestion</span>
      <span className="inline-flex items-center gap-1"><Kbd>D</Kbd> dismiss</span>
      <span className="inline-flex items-center gap-1"><Kbd>E</Kbd> explain</span>
    </div>
  );
}

export function DecisionChip({ r, review }: { r: RuleResult; review: Review }) {
  if (!isFlag(r)) return null;
  const d = review.decisions[r.ruleId];
  if (d) return <span className="rounded-[4px] bg-decided-bg px-1.5 py-[1px] type-tag font-semibold text-decided-fg">{d.kind === "counsel" ? "Counsel" : d.kind === "handle" ? "Handling" : "Dismissed"}</span>;
  if (!r.suggestedRoute) return null;
  return <span className="rounded-[4px] border border-dashed border-suggest-chip px-1.5 type-tag font-medium text-suggest-chip-ink">{r.suggestedRoute === "counsel" ? "Counsel?" : "Handle?"}</span>;
}

/** "Ask the vendor for Exhibit B and the Order Form to confirm it." */
export function askFor(docs: string[]) {
  const named = docs.map((d) => (/^(Exhibit|Schedule|Appendix|Annex) /.test(d) ? d : `the ${d}`));
  return `No decision needed. Ask the vendor for ${named.join(" and ")} to confirm it.`;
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

/** Explain, with the E hint where there's a keyboard and a 44px target on touch. */
export function ExplainToggle({ review }: { review: Review }) {
  return (
    <button type="button" aria-expanded={review.explain} onClick={() => review.setExplain(!review.explain)} className="inline-flex h-8 items-center gap-2 font-medium text-ink-2 hover:text-ink active:text-ink pointer-coarse:h-11">
      {review.explain ? "Hide explanation" : "Explain"} <Kbd>E</Kbd>
    </button>
  );
}

/** J/K for fingers: previous and next rule, 44px each. */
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
