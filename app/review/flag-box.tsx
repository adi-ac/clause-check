"use client";
// The flag box: what Margin's open note and Queue's card say about one rule, in what order. Ledger, picked by
// Adi on Dec 8 with his changes (docs/decisions/2026-12-08-flag-box-ledger.md):
// - A label column beside the text, a divider (the line role) between every section, from the title block to
//   the decision buttons.
// - The Contract row only when there is something to say: no clause found, a quote that failed the check, or
//   other clauses cited. A quote that matches word for word needs no row (on a phone the cited clause is shown
//   above the rows, with the check line only when a quote failed).
// - The finding without its sentence that only restates the rule (restatement.ts): the Rule row says it.
// - "Rule", "Impact" (the explanation) and "Counter" (the standard fix, plain text) always shown; there is no
//   Explain toggle. "Suggestion" for the suggested decision.
// - No confidence row (Adi, Dec 8: docs/decisions/2026-12-08-confidence-row.md). The pipeline keeps the band and
//   its basis; what the reader needs from the basis shows in the Depends on, Contract and Suggestion rows.
// - No keyboard shortcuts or key hints.

import { useLayoutEffect, useRef } from "react";
import type { Clause, Playbook, RuleResult } from "../../lib/pipeline/types.ts";
import {
  DECISION_LABEL, DISMISS_REASONS, Excerpt, QuoteCheck, STATE_INK, StateIcon, Chevron,
  isFlag, notFoundLine, ref, routeReason, ruleOf, stateKind, unnumbered, useStateLabel, type DecisionKind, type Review, type SampleProps,
} from "./shared.tsx";
import { withoutRestatement } from "./restatement.ts";

/** "note": Margin's open note beside the clause. "card": Queue's note on a phone. */
type Mode = "note" | "card";
interface BoxProps {
  r: RuleResult;
  review: Review;
  playbook: Playbook;
  sample: SampleProps;
  mode: Mode;
}

const KINDS: DecisionKind[] = ["counsel", "handle", "dismiss"];

/** The box's fixed words: its row labels and the lines it writes itself (the decisions' labels and the dismissal
 *  reasons are DECISION_LABEL and DISMISS_REASONS in shared.tsx). /system and DESIGN.md read them from here. */
export const ROW_LABELS = {
  contract: "Contract",
  finding: "Finding",
  rule: "Rule",
  depends: "Depends on",
  impact: "Impact",
  counter: "Counter",
  decision: "Decision",
  suggestion: "Suggestion",
} as const;
export const BOX_WORDS = {
  dismissPrompt: "Why dismiss this flag?",
  cancel: "Cancel",
  noDecision: "No decision needed.",
  noFix: "The playbook has no standard fix for this rule.",
} as const;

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

/** Every decision button, in every look: the hand cursor on hover (Adi, Dec 13). */
const BTN = "inline-flex cursor-pointer items-center justify-center gap-2 rounded-full border type-button whitespace-nowrap transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.97]";
/** The suggested button's outline: its 1px border, plus --suggest-edge-extra drawn inward as an inset shadow in the
 *  border's color, so a heavier outline never changes the button's size (0 today; /proto/button tries more). */
export const BTN_SUGGESTED = `${BTN} border-suggest-border bg-suggest-bg text-suggest-fg hover:bg-suggest-hover shadow-[inset_0_0_0_var(--suggest-edge-extra)_var(--color-suggest-border)]`;
export const BTN_CHOSEN = `${BTN} border-decided-bg bg-decided-bg text-decided-fg`;
/** The others: stroked in btn-border-note, lighter than btn-border in light (Adi's picks, Dec 13: Margin's open note,
 *  then the phone's note); btn-border-hover on hover. */
export const BTN_OTHER = `${BTN} border-btn-border-note bg-btn-bg text-ink hover:border-btn-border-hover`;
/** What a decision moves on along (Dec 20): Margin's note the page's order (the notes column's, note-order.ts), Queue's
 *  card the rules' order, as its carousel and chevrons. */
const ALONG: Record<Mode, "page" | "items"> = { note: "page", card: "items" };
/** A note's buttons are 36px, with a mouse or on touch, where a finger has 44 (tap-area; --tap-press undoes BTN's shrink
 *  while pressed); a phone's card draws them at 44. */
const H: Record<Mode, string> = { note: "h-9 px-3 tap-area [--tap-press:calc(1/0.97)]", card: "h-11 px-3 text-[14px]" };

/** One decision button, in the review's three looks: suggested (outlined on a tint), chosen (filled), other. */
function DecisionButton({ r, review, k, size, last }: { r: RuleResult; review: Review; k: DecisionKind; size: Mode; last: boolean }) {
  const d = review.decisions[r.ruleId];
  const suggested = r.suggestedRoute === k && !d;
  const chosen = d?.kind === k;
  return (
    <button
      type="button"
      aria-pressed={chosen}
      // The chosen button, clicked again, clears the decision (Dec 17): with the decided line gone, it's how Dana undoes
      // one, at every width; aria-pressed says which is chosen.
      onClick={() => (chosen ? review.decide(r.ruleId, null) : k === "dismiss" ? review.setDismissing(true) : review.decideAndAdvance(r.ruleId, { kind: k }, ALONG[size]))}
      className={`${chosen ? BTN_CHOSEN : suggested ? BTN_SUGGESTED : BTN_OTHER} ${H[size]} ${last && size === "note" ? "tap-area-wraps" : ""} flex-auto !px-2`}
    >
      {DECISION_LABEL[k]}
    </button>
  );
}

/** The three reasons for a dismissal, and Cancel (Adi's picks, Dec 14, /proto/dismiss): the question
 *  --dismiss-question-gap above the first reason, the reasons --dismiss-gap apart, Cancel --dismiss-cancel-gap under the
 *  last (/proto/dismiss2); each reason a pill stroked like the decision buttons that aren't recommended (btn-border-note),
 *  its label centred; Cancel muted text, centred across the box. */
function DismissReasons({ r, review, size }: { r: RuleResult; review: Review; size: Mode }) {
  return (
    <div>
      <div className="mb-(--dismiss-question-gap) font-semibold">{BOX_WORDS.dismissPrompt}</div>
      <div className="space-y-(--dismiss-gap)">
      {DISMISS_REASONS.map((reason) => (
        <button
          key={reason}
          type="button"
          onClick={() => review.decideAndAdvance(r.ruleId, { kind: "dismiss", reason }, ALONG[size])}
          className={`flex w-full items-center justify-center gap-2 rounded-full border border-btn-border-note bg-btn-bg px-3 text-center hover:border-btn-border-hover active:bg-sunken ${size === "card" ? "h-11" : "h-9 tap-area"}`}
        >
          {reason}
        </button>
      ))}
      </div>
      <button type="button" onClick={() => review.setDismissing(false)} className={`mt-(--dismiss-cancel-gap) block h-8 w-full px-1 text-center text-muted hover:text-ink ${size === "card" ? "pointer-coarse:h-11" : "tap-area [--tap-x:0px] [--tap-shift:var(--tap-cancel-shift)]"}`}>
        {BOX_WORDS.cancel}
      </button>
    </div>
  );
}

function Buttons({ r, review, playbook, size }: Pick<BoxProps, "r" | "review" | "playbook"> & { size: Mode }) {
  const f = facts(r, review, playbook);
  if (f.passed) return null;
  if (f.dismissing) return <DismissReasons r={r} review={review} size={size} />;
  return (
    // No line recording the decision above the buttons (Dec 17): the chosen button's filled look shows it, and clicking
    // it again clears it. In a note the row is a container, so the last button's tap area can tell when it has dropped to
    // a row of its own (tap-area-wraps).
    <div className={`flex flex-wrap gap-1.5 ${size === "note" ? "@container" : ""}`}>
      {KINDS.map((k, i) => (
        <DecisionButton key={k} r={r} review={review} k={k} size={size} last={i === KINDS.length - 1} />
      ))}
    </div>
  );
}

/** What a passed rule says instead of decisions. */
function passedLine(r: RuleResult) {
  const docs = r.dependsOnMissing;
  if (!docs.length) return BOX_WORDS.noDecision;
  const named = docs.map((d) => (/^(Exhibit|Schedule|Appendix|Annex) /.test(d) ? d : `the ${d}`));
  return `${BOX_WORDS.noDecision} Ask the vendor for ${named.join(" and ")} to confirm it.`;
}

// ---------- The contract's words (Queue's note) ----------

/** The clauses a result cites, in contract order. */
function citedClauses(r: RuleResult, sample: SampleProps) {
  const out: { file: string; clause: Clause }[] = [];
  for (const d of sample.documents) {
    for (const c of d.clauses) if (r.quotes.some((q) => q.file === d.file && q.clauseId === c.id)) out.push({ file: d.file, clause: c });
  }
  return out;
}

/** On a phone (Dec 11, branch mobile): the cited clause alone, its number, heading and words with the quote
 *  underlined; no label, no neighbouring clauses and no link to the full contract (the bottom bar's description
 *  button opens it). The check line stays when a quote failed, since a failed quote is never shown as matching. A rule
 *  with no clause has no box: its Finding says Not found. */
function Evidence({ r, sample }: Pick<BoxProps, "r" | "sample">) {
  const cited = citedClauses(r, sample);
  const bad = r.quotes.find((q) => q.check !== "verified");
  return (
    <div className="space-y-3">
      {cited.map(({ file, clause }) => (
        <div key={`${file}-${clause.id}`}>
          {/* A Preamble or a Note has no number here either: its heading alone (Dec 10). */}
          <div className="flex items-baseline gap-2">
            {!unnumbered(clause) && <span className="shrink-0 type-ref type-ref-cited text-doc-ink">{ref(clause.id)}</span>}
            <span className="type-clause-head text-doc-ink">{clause.heading}</span>
          </div>
          <div className="mt-(--clause-head-gap-tight)"><Excerpt clause={clause} file={file} r={r} /></div>
        </div>
      ))}
      {bad && <QuoteCheck q={bad} />}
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
  const stateLabel = useStateLabel();
  const f = facts(r, review, playbook);
  const note = mode === "note" ? contractNote(r, sample) : null;
  const deps = r.dependsOnMissing.map((doc) => ({ doc, why: r.missingDocumentChecks.find((m) => m.document === doc)?.reason }));
  return (
    <dl>
      {note && <Row label={ROW_LABELS.contract} mode={mode}>{note}</Row>}
      <Row
        label={ROW_LABELS.finding}
        mode={mode}
        tag={
          <span className={`inline-flex items-center font-medium ${stateKind(r) === "flag" ? "gap-(--state-gap-box-flag)" : "gap-(--state-gap-box)"} ${STATE_INK[stateKind(r)]}`}>
            <BoxIcon r={r} /> {stateLabel(r)}
          </span>
        }
      >
        <p className="text-pretty">{withoutRestatement(r.reason)}</p>
      </Row>
      <Row label={ROW_LABELS.rule} mode={mode}>
        <p>{f.rule.text}</p>
      </Row>
      {deps.length > 0 && (
        <Row label={ROW_LABELS.depends} mode={mode}>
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
      <Row label={ROW_LABELS.impact} mode={mode}>
        <p className="text-pretty">{r.explain}</p>
      </Row>
      {f.flag && (
        <Row label={ROW_LABELS.counter} mode={mode}>
          {r.standardFix ? <p className="text-pretty">{r.standardFix}</p> : <p>{BOX_WORDS.noFix}</p>}
        </Row>
      )}
      {f.passed ? (
        <Row label={ROW_LABELS.decision} mode={mode}>
          <p>{passedLine(r)}</p>
        </Row>
      ) : f.d ? null : (
        <Row label={ROW_LABELS.suggestion} mode={mode}>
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

/** The phone note's scrolling middle. Pulling it down past the top (iOS's rubber band) moves the content down and shows
 *  what's behind it: the scroller's own ground, which stays put while the content moves. While the scroller is at its
 *  top, that ground is a strip in the contract box's ground (excerpt), exactly as tall as the box, so at rest the box
 *  covers it and a pull shows the box's ground above the box instead of the card's. Scrolled down at all, the strip goes,
 *  so it never shows through the rows, which stay clear. Nothing opaque is added near the card's rounded corners, so
 *  nothing changes at rest. With no box (Not found) there's no strip: the card's ground shows (Dec 11; an earlier
 *  ::before hung above the box didn't paint on iOS, which draws only a scroller's scrollable area while it bounces). */
function NoteScroll({ box, children }: { box: boolean; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const boxEl = el?.querySelector<HTMLElement>("[data-note-excerpt]");
    if (!el || !box || !boxEl) return;
    // Rounded down, so the strip never shows below the box when its height is fractional.
    const size = () => el.style.setProperty("--note-box-h", `${Math.floor(boxEl.getBoundingClientRect().height)}px`);
    const top = () => el.toggleAttribute("data-at-top", el.scrollTop <= 0);
    size();
    top();
    const ro = new ResizeObserver(size);
    ro.observe(boxEl);
    el.addEventListener("scroll", top, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener("scroll", top);
      el.removeAttribute("data-at-top");
    };
  }, [box]);
  return (
    <div
      ref={ref}
      data-note-scroll
      className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden data-at-top:bg-[linear-gradient(var(--color-excerpt),var(--color-excerpt))] data-at-top:bg-[length:100%_var(--note-box-h,0px)] data-at-top:bg-top data-at-top:bg-no-repeat"
    >
      {children}
    </div>
  );
}

export function FlagBox({ r, review, playbook, sample, mode }: BoxProps) {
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
          <div data-note-bar className="mt-(--box-pad-above) border-t border-line pt-(--box-pad-below)">
            <Buttons r={r} review={review} playbook={playbook} size="note" />
          </div>
        )}
      </div>
    );
  }
  // Queue's note on a phone (Dec 11, branch mobile): always open, filling the height between the header and the bottom
  // bar. The heading and the decision bar stay put; only what's between them scrolls. The heading has no button and
  // no chevron (nothing collapses), and as much space under it as above. The decision bar has no shadow, count or
  // chevrons: the bottom bar moves between notes.
  const passed = r.state === "passed";
  const box = r.quotes.length > 0;
  return (
    <div className="flex h-full flex-col">
      <h1 id={`note-${r.ruleId}`} className="flex-none border-b border-excerpt-rule p-4 type-box-title-lg text-balance">{r.ruleTitle}</h1>
      <NoteScroll box={box}>
        {box && (
          <div data-note-excerpt className="border-b border-excerpt-rule bg-excerpt px-4 py-4">
            <Evidence r={r} sample={sample} />
          </div>
        )}
        <div className={`px-4 ${passed ? "pb-(--card-pad-end)" : "pb-1"}`}>
          <Rows r={r} review={review} playbook={playbook} sample={sample} mode="card" />
        </div>
      </NoteScroll>
      {!passed && (
        <div data-note-bar className="flex-none border-t border-line px-3 py-3">
          <Buttons r={r} review={review} playbook={playbook} size="card" />
        </div>
      )}
    </div>
  );
}
