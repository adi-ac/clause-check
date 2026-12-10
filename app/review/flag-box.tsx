"use client";
// The flag box: what Margin's open note and Queue's card say about one rule, in what order. Ledger, picked by
// Adi on Dec 8 with his changes (docs/decisions/2026-12-08-flag-box-ledger.md):
// - A label column beside the text, a divider (the line role) between every section, from the title block to
//   the decision buttons.
// - The Contract row only when there is something to say: no clause found, a quote that failed the check, or
//   other clauses cited. A quote that matches word for word needs no row (on a phone the cited clause is shown
//   in context above the rows, with the check line only when a quote failed).
// - The finding without its sentence that only restates the rule (restatement.ts): the Rule row says it.
// - "Rule", "Impact" (the explanation) and "Counter" (the standard fix, plain text) always shown; there is no
//   Explain toggle. "Suggestion" for the suggested decision.
// - No confidence row (Adi, Dec 8: docs/decisions/2026-12-08-confidence-row.md). The pipeline keeps the band and
//   its basis; what the reader needs from the basis shows in the Depends on, Contract and Suggestion rows.
// - No keyboard shortcuts or key hints.

import type { Clause, Playbook, RuleResult } from "../../lib/pipeline/types.ts";
import {
  DECISION_LABEL, DISMISS_REASONS, Excerpt, PrevNext, QuoteCheck, SAFE_BOTTOM, STATE_INK, StateIcon, Chevron,
  isFlag, notFoundLine, ref, routeReason, ruleOf, stateKind, unnumbered, type DecisionKind, type Review, type SampleProps,
} from "./shared.tsx";
import { withoutRestatement } from "./restatement.ts";

/** "note": Margin's open note beside the clause. "card": Queue's card on a phone. */
type Mode = "note" | "card";
interface BoxProps {
  r: RuleResult;
  review: Review;
  playbook: Playbook;
  sample: SampleProps;
  mode: Mode;
  /** Queue only: open the full-contract sheet. */
  openSheet?: () => void;
}

const KINDS: DecisionKind[] = ["counsel", "handle", "dismiss"];

/** The facts the box reads. */
function facts(r: RuleResult, review: Review, playbook: Playbook) {
  return {
    rule: ruleOf(playbook, r.ruleId),
    flag: isFlag(r),
    passed: r.state === "passed",
    d: review.decisions[r.ruleId],
    suggested: r.suggestedRoute,
    dismissing: review.dismissing && review.current?.ruleId === r.ruleId,
    why: routeReason(r),
  };
}

// ---------- Decisions ----------

const BTN = "inline-flex items-center justify-center gap-2 rounded-full border type-button whitespace-nowrap transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.97]";
/** The suggested button's outline: its 1px border, plus --suggest-edge-extra drawn inward as an inset shadow in the
 *  border's color, so a heavier outline never changes the button's size (0 today; /proto/button tries more). */
const BTN_SUGGESTED = `${BTN} border-suggest-border bg-suggest-bg text-suggest-fg hover:bg-suggest-hover shadow-[inset_0_0_0_var(--suggest-edge-extra)_var(--color-suggest-border)]`;
const BTN_CHOSEN = `${BTN} border-decided-bg bg-decided-bg text-decided-fg`;
const BTN_OTHER = `${BTN} border-btn-border bg-btn-bg text-ink hover:border-btn-border-hover`;
const H: Record<Mode, string> = { note: "h-9 px-3 pointer-coarse:h-11", card: "h-11 px-3 text-[14px]" };

/** One decision button, in the review's three looks: suggested (outlined on a tint), chosen (filled), other. */
function DecisionButton({ r, review, k, size }: { r: RuleResult; review: Review; k: DecisionKind; size: Mode }) {
  const d = review.decisions[r.ruleId];
  const suggested = r.suggestedRoute === k && !d;
  const chosen = d?.kind === k;
  return (
    <button
      type="button"
      aria-pressed={chosen}
      onClick={() => (k === "dismiss" ? review.setDismissing(true) : review.decideAndAdvance(r.ruleId, { kind: k }))}
      className={`${chosen ? BTN_CHOSEN : suggested ? BTN_SUGGESTED : BTN_OTHER} ${H[size]} flex-auto !px-2`}
    >
      {DECISION_LABEL[k]}
    </button>
  );
}

/** The three reasons for a dismissal, and Cancel. */
function DismissReasons({ r, review, size }: { r: RuleResult; review: Review; size: Mode }) {
  return (
    <div className="space-y-1.5">
      <div className="font-semibold">Why dismiss this flag?</div>
      {DISMISS_REASONS.map((reason) => (
        <button
          key={reason}
          type="button"
          onClick={() => review.decideAndAdvance(r.ruleId, { kind: "dismiss", reason })}
          className={`flex w-full items-center gap-2 rounded-full border border-btn-border bg-btn-bg px-3 text-left hover:border-btn-border-hover active:bg-sunken ${size === "card" ? "h-11" : "h-9 pointer-coarse:h-11"}`}
        >
          {reason}
        </button>
      ))}
      <button type="button" onClick={() => review.setDismissing(false)} className="h-8 px-1 text-muted hover:text-ink pointer-coarse:h-11">
        Cancel
      </button>
    </div>
  );
}

/** "Send to counsel · overrides the suggestion (I'll handle it)", with Undo. */
function DecidedLine({ r, review, className = "" }: { r: RuleResult; review: Review; className?: string }) {
  const d = review.decisions[r.ruleId];
  if (!d) return null;
  const s = r.suggestedRoute;
  return (
    <div className={`flex items-center justify-between gap-3 rounded-md bg-sunken px-3 py-2 ${className}`}>
      <span>
        <span className="font-semibold">{DECISION_LABEL[d.kind]}</span>
        {d.reason ? `: ${d.reason}` : ""}
        <span className="text-muted">{d.kind === s ? " · confirmed suggestion" : s ? ` · overrides the suggestion (${DECISION_LABEL[s]})` : ""}</span>
      </span>
      <button type="button" onClick={() => review.decide(r.ruleId, null)} className="-my-1 shrink-0 px-1 font-medium text-ink underline underline-offset-2 pointer-coarse:-my-3 pointer-coarse:min-h-11 pointer-coarse:px-2">
        Undo
      </button>
    </div>
  );
}

function Buttons({ r, review, playbook, size }: Pick<BoxProps, "r" | "review" | "playbook"> & { size: Mode }) {
  const f = facts(r, review, playbook);
  if (f.passed) return null;
  if (f.dismissing) return <DismissReasons r={r} review={review} size={size} />;
  return (
    <div className="space-y-2">
      {f.d && <DecidedLine r={r} review={review} className={size === "card" ? "type-small leading-snug" : ""} />}
      <div className="flex flex-wrap gap-1.5">
        {KINDS.map((k) => (
          <DecisionButton key={k} r={r} review={review} k={k} size={size} />
        ))}
      </div>
    </div>
  );
}

/** What a passed rule says instead of decisions. */
function passedLine(r: RuleResult) {
  const docs = r.dependsOnMissing;
  if (!docs.length) return "No decision needed.";
  const named = docs.map((d) => (/^(Exhibit|Schedule|Appendix|Annex) /.test(d) ? d : `the ${d}`));
  return `No decision needed. Ask the vendor for ${named.join(" and ")} to confirm it.`;
}

// ---------- The contract's words (Queue's card) ----------

/** A neighbouring clause as one line: its number, heading and words; a Preamble or a Note, no number. */
function peek(c: Clause) {
  return `${unnumbered(c) ? "" : `${ref(c.id)} `}${c.heading} · ${c.text}`;
}

/** Cited clauses in contract order, each with its neighbours. */
function citedClauses(r: RuleResult, sample: SampleProps) {
  const out: { file: string; clause: Clause; prev?: Clause; next?: Clause }[] = [];
  for (const d of sample.documents) {
    d.clauses.forEach((c, i) => {
      if (r.quotes.some((q) => q.file === d.file && q.clauseId === c.id)) out.push({ file: d.file, clause: c, prev: d.clauses[i - 1], next: d.clauses[i + 1] });
    });
  }
  return out;
}

/** On a phone: the cited clause in context, its neighbours as one line each, the check line when a quote failed,
 *  and the way into the full contract. A rule with no clause says what was searched. */
function Evidence({ r, sample, openSheet }: Pick<BoxProps, "r" | "sample" | "openSheet">) {
  if (!r.quotes.length) {
    return (
      <div className="space-y-1">
        <div className="font-semibold">No matching clause</div>
        <p className="text-muted">{notFoundLine(r, sample.documents)}</p>
      </div>
    );
  }
  const cited = citedClauses(r, sample);
  const bad = r.quotes.find((q) => q.check !== "verified");
  return (
    <div className="space-y-3">
      {cited.map(({ file, clause, prev, next }, k) => (
        <div key={clause.id}>
          {prev && k === 0 && <p className="truncate type-peek text-doc-faint">{peek(prev)}</p>}
          {/* A Preamble or a Note has no number here either: its heading alone (Dec 10). */}
          <div className="mt-1.5 flex items-baseline gap-2">
            {!unnumbered(clause) && <span className="shrink-0 type-ref type-ref-cited text-doc-ink">{ref(clause.id)}</span>}
            <span className="type-clause-head text-doc-ink">{clause.heading}</span>
          </div>
          <div className="mt-(--clause-head-gap-tight)"><Excerpt clause={clause} file={file} r={r} /></div>
          {next && k === cited.length - 1 && <p className="mt-1.5 truncate type-peek text-doc-faint">{peek(next)}</p>}
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-x-3">
        {bad && <QuoteCheck q={bad} />}
        <button type="button" onClick={openSheet} className="ml-auto type-small font-medium text-ink-2 underline underline-offset-2 hover:text-ink pointer-coarse:min-h-11">
          Read it in the full contract
        </button>
      </div>
    </div>
  );
}

/** Beside the contract (Margin), what the Contract row would say beyond "matches word for word", or null when
 *  that's all there is: the words are already highlighted in the contract. */
function contractNote(r: RuleResult, sample: SampleProps): React.ReactNode | null {
  if (!r.quotes.length) return <p>{notFoundLine(r, sample.documents)}</p>;
  const bad = r.quotes.find((q) => q.check !== "verified");
  if (bad) return <QuoteCheck q={bad} size="body" />;
  const ids = [...new Set(r.quotes.map((q) => q.clauseId))];
  if (ids.length > 1) return <p>Cites {ids.map(ref).join(" and ")}, each word for word.</p>;
  return null;
}

// ---------- The rows ----------

/** The Finding row's state icon: weight 600, filled (Adi's pick, Dec 10, /proto/polish2), at its own size
 *  (--state-icon-box, 1.15em). The notes list and Queue's strip draw StateIcon at weight 400. */
function BoxIcon({ r }: { r: RuleResult }) {
  return <span className="inline-flex [--state-icon:var(--state-icon-box)]"><StateIcon r={r} weight={600} /></span>;
}

/** A label beside the text, with a divider above every row (from the value text, but under the title, where it
 *  runs the box's width inside its padding) and 16px around each divider. A tag, if any, is the first line of the text. */
function Row({ label, tag, mode, children }: { label: string; tag?: React.ReactNode; mode: Mode; children?: React.ReactNode }) {
  return (
    <div className={`grid gap-x-3 border-t border-line pt-(--box-pad-below) pb-(--box-pad-above) divider-from-value ${mode === "note" ? "grid-cols-[92px_minmax(0,1fr)] last:pb-0 [--value-at:var(--box-value-at-note)]" : "grid-cols-[88px_minmax(0,1fr)] first:border-t-0 [--value-at:var(--box-value-at-card)]"}`}>
      <dt className="pt-[3px] type-eyebrow text-faint">{label}</dt>
      {/* Every value in the box in the same ink (Dec 10); labels, state labels and the quote check keep theirs. */}
      <dd className="min-w-0 space-y-1 leading-(--box-leading) text-ink">
        {tag && <div className="flex flex-wrap items-center gap-x-2">{tag}</div>}
        {children}
      </dd>
    </div>
  );
}

function Rows({ r, review, playbook, sample, mode }: Pick<BoxProps, "r" | "review" | "playbook" | "sample" | "mode">) {
  const f = facts(r, review, playbook);
  const note = mode === "note" ? contractNote(r, sample) : null;
  const deps = r.dependsOnMissing.map((doc) => ({ doc, why: r.missingDocumentChecks.find((m) => m.document === doc)?.reason }));
  return (
    <dl>
      {note && <Row label="Contract" mode={mode}>{note}</Row>}
      <Row
        label="Finding"
        mode={mode}
        tag={
          <span className={`inline-flex items-center font-medium ${stateKind(r) === "flag" ? "gap-(--state-gap-box-flag)" : "gap-(--state-gap-box)"} ${STATE_INK[stateKind(r)]}`}>
            <BoxIcon r={r} /> {r.state === "passed" && r.dependsOnMissing.length ? "Passed, depends" : r.label}
          </span>
        }
      >
        <p className="text-pretty">{withoutRestatement(r.reason)}</p>
      </Row>
      <Row label="Rule" mode={mode}>
        <p>{f.rule.text}</p>
      </Row>
      {deps.length > 0 && (
        <Row label="Depends on" mode={mode}>
          {/* One entry per document, --dep-entry-gap apart; in each, the name and its reason --dep-gap apart. */}
          <div className="flex flex-col gap-(--dep-entry-gap)">
            {deps.map((d) => (
              <div key={d.doc} className="flex flex-col gap-(--dep-gap)">
                {/* The document's name alone, in the Suggestion's action weight; the row lists only documents that
                    weren't uploaded (Adi, Dec 10). Its reason at the box's body size. */}
                <p className="font-semibold">{d.doc}</p>
                {d.why && <p className="text-pretty">{d.why}</p>}
              </div>
            ))}
          </div>
        </Row>
      )}
      <Row label="Impact" mode={mode}>
        <p className="text-pretty">{r.explain}</p>
      </Row>
      {f.flag && (
        <Row label="Counter" mode={mode}>
          {r.standardFix ? <p className="text-pretty">{r.standardFix}</p> : <p>The playbook has no standard fix for this rule.</p>}
        </Row>
      )}
      {f.passed ? (
        <Row label="Decision" mode={mode}>
          <p>{passedLine(r)}</p>
        </Row>
      ) : f.d ? null : (
        <Row label="Suggestion" mode={mode}>
          {/* The action as a title on its own line, no period; the reason under it, --suggest-gap below (Adi, Dec 10). */}
          <div className="flex flex-col gap-(--suggest-gap)">
            <p className="font-semibold">{DECISION_LABEL[f.suggested ?? "counsel"]}</p>
            <p className="text-pretty">{f.why}</p>
          </div>
        </Row>
      )}
    </dl>
  );
}

/** Queue's bottom edge: where you are, previous and next, and the decisions under the thumb. */
function StickyBar({ r, review, children }: { r: RuleResult; review: Review; children?: React.ReactNode }) {
  const { flags, items, index } = review;
  const count = isFlag(r) ? `Flag ${flags.indexOf(r) + 1} of ${flags.length}` : `Passed rule ${index - flags.length + 1} of ${items.length - flags.length}`;
  return (
    <div className={`sticky bottom-0 space-y-2 rounded-b-[calc(var(--radius-card)-1px)] border-t border-line bg-surface px-3 pt-1.5 shadow-bar ${SAFE_BOTTOM}`}>
      <div className="flex items-center justify-between">
        <span className="type-small text-muted tabular-nums">{count}</span>
        <PrevNext review={review} className="-mr-1.5" />
      </div>
      {children}
    </div>
  );
}

export function FlagBox({ r, review, playbook, sample, mode, openSheet }: BoxProps) {
  if (mode === "note") {
    return (
      <div>
        {/* The header collapses the note (Dec 10): no rule open, nothing underlined. */}
        <h2 className="pb-(--box-pad-above) type-box-title">
          <button type="button" aria-expanded onClick={review.close} className="flex w-full cursor-pointer items-start justify-between gap-3 text-left text-balance">
            <span data-note-line>{r.ruleTitle}</span>
            <span className="mt-[3px] shrink-0"><Chevron up /></span>
          </button>
        </h2>
        <Rows r={r} review={review} playbook={playbook} sample={sample} mode="note" />
        {r.state !== "passed" && (
          <div className="mt-(--box-pad-above) border-t border-line pt-(--box-pad-below)">
            <Buttons r={r} review={review} playbook={playbook} size="note" />
          </div>
        )}
      </div>
    );
  }
  return (
    <>
      {/* The header collapses the card back to the list of rules (Dec 10), as the note's does in Margin. */}
      <h1 className="p-4 type-box-title-lg">
        <button type="button" aria-expanded onClick={review.close} className="flex w-full cursor-pointer items-start justify-between gap-3 text-left text-balance pointer-coarse:min-h-11">
          <span>{r.ruleTitle}</span>
          <span className="mt-[5px] shrink-0"><Chevron up /></span>
        </button>
      </h1>
      <div className="border-y border-line bg-inset px-4 py-4">
        <div className="mb-1 type-eyebrow text-faint">Contract</div>
        <Evidence r={r} sample={sample} openSheet={openSheet} />
      </div>
      <div className={`px-4 ${r.state === "passed" ? "pb-(--card-pad-end)" : "pb-1"}`}>
        <Rows r={r} review={review} playbook={playbook} sample={sample} mode="card" />
      </div>
      <StickyBar r={r} review={review}>
        <Buttons r={r} review={review} playbook={playbook} size="card" />
      </StickyBar>
    </>
  );
}
