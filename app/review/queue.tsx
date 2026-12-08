"use client";
// Queue, the review screen below 768 wide (review-screen.tsx picks it). One decision at a time: a single
// rule fills the screen with the cited clause in context, the decisions stick to the bottom of the card
// while you read, and the full contract is a sheet from the bottom you open on purpose (O).
// From 768 up the screen is Margin instead.

import { useEffect, useRef, useState } from "react";
import type { Clause } from "../../lib/pipeline/types.ts";
import {
  AppHeader, ClauseText, Confidence, DECISION_LABEL, Decisions, Excerpt, ExplainBody, ExplainToggle, Kbd, KeyHints, MissingDocs, PrevNext,
  QuoteCheck, SAFE_BOTTOM, SHELL, STATE_INK, Tag, askFor, clauseDomId, isFlag, notFoundLine, ref, ruleOf, stateKind, useScrollToClause, type Props, type Review,
} from "./shared.tsx";

const EASE = "cubic-bezier(0.32, 0.72, 0, 1)";

function Strip({ review }: { review: Review }) {
  return (
    <ol className="flex" aria-label="Rules">
      {review.items.map((x, i) => {
        const d = review.decisions[x.ruleId];
        const flag = isFlag(x);
        const color = !flag
          ? stateKind(x) === "depends" ? "bg-depends/40" : "bg-pass/40"
          : d ? "bg-decided-bg" : x.state === "not_found" ? "bg-strip-notfound" : "bg-strip-flag";
        return (
          <li key={x.ruleId} className="flex-1">
            <button
              type="button"
              onClick={() => review.select(i)}
              aria-label={`${x.ruleTitle}: ${d ? DECISION_LABEL[d.kind] : x.label}`}
              aria-current={i === review.index || undefined}
              className="group block w-full px-0.5 py-2 pointer-coarse:py-[19px]"
            >
              <span className={`block h-1.5 rounded-full ${color} ${i === review.index ? "outline-2 outline-offset-2 outline-selected" : "group-hover:opacity-70"}`} />
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/** On a review held by the caller (review-screen.tsx), so it carries over to Margin and back. */
export function Queue({ sample, samples, playbook, review }: Props & { review: Review }) {
  const { items, flags, current: r, index } = review;
  const rule = ruleOf(playbook, r.ruleId);
  const [drawer, setDrawerState] = useState(false);
  const drawerBody = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  useScrollToClause(drawerBody, drawer ? r : undefined, 120);

  // Focus goes into the drawer when it opens and back to what opened it when it closes.
  const setDrawer = (open: boolean | ((v: boolean) => boolean)) => {
    setDrawerState((v) => {
      const next = typeof open === "function" ? open(v) : open;
      if (next && !v) opener.current = document.activeElement as HTMLElement | null;
      if (!next && v) requestAnimationFrame(() => opener.current?.focus?.());
      return next;
    });
  };
  useEffect(() => {
    if (drawer) closeBtn.current?.focus({ preventScroll: true });
  }, [drawer]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "o" || e.key === "O") setDrawer((v) => !v);
      else if (e.key === "Escape") setDrawer(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // Cited clauses in contract order, each with its neighbours for context.
  const cited: { file: string; clause: Clause; prev?: Clause; next?: Clause }[] = [];
  for (const d of sample.documents) {
    d.clauses.forEach((c, i) => {
      if (r.quotes.some((q) => q.file === d.file && q.clauseId === c.id)) cited.push({ file: d.file, clause: c, prev: d.clauses[i - 1], next: d.clauses[i + 1] });
    });
  }
  const flagNo = flags.indexOf(r) + 1;
  const allDone = review.decided === flags.length;
  const passed = r.state === "passed";

  return (
    <div className={SHELL}>
      <AppHeader sample={sample} samples={samples} review={review} />
      <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto max-w-[760px] px-3 pb-4 pt-3">
          <Strip review={review} />
          <div className="mt-1 flex items-center justify-between gap-3 type-small text-muted tabular-nums">
            <span>{passed ? `Passed rule ${index - flags.length + 1} of ${items.length - flags.length}` : `Flag ${flagNo} of ${flags.length}`}</span>
            <KeyHints />
            <button type="button" onClick={() => setDrawer(true)} className="inline-flex h-11 items-center rounded-md border border-line bg-surface px-3 text-[length:var(--ui-size)] font-medium text-ink active:bg-sunken">
              Full contract
            </button>
          </div>

          {allDone && (
            <section className="mt-5 rounded-lg border border-line bg-surface p-4">
              <h2 className="font-semibold">All {flags.length} flags decided</h2>
              <ul className="mt-2 divide-y divide-line">
                {flags.map((f) => {
                  const d = review.decisions[f.ruleId]!;
                  return (
                    <li key={f.ruleId} className="flex flex-wrap items-baseline justify-between gap-x-4 py-1.5">
                      <span>{f.ruleTitle}</span>
                      <span className="text-muted">
                        <span className="font-medium text-ink">{DECISION_LABEL[d.kind]}</span>
                        {d.reason ? `: ${d.reason}` : ""}
                        {d.kind !== f.suggestedRoute && f.suggestedRoute ? " · overridden" : ""}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <article key={r.ruleId} className="mt-5 rounded-xl border border-line bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <div className="space-y-2 p-4 pb-4">
              <div className="flex items-center gap-2">
                <Tag tag={r.tag} />
                <span className={`${STATE_INK[stateKind(r)]} ${passed ? "" : "font-medium"}`}>{r.label}</span>
              </div>
              <h1 className="text-balance type-heading-lg">{r.ruleTitle}</h1>
              <p className="text-[14px] text-muted">Playbook rule: {rule.text}</p>
            </div>

            {/* The contract, in context */}
            <div className="border-y border-line bg-doc-bg px-4 py-4">
              {cited.length === 0 ? (
                <div className="space-y-1">
                  <div className="font-semibold">No matching clause</div>
                  <p className="text-muted">{notFoundLine(r, sample.documents)}</p>
                  <MissingDocs run={sample.run} className="type-small" />
                </div>
              ) : (
                <div className="space-y-3">
                  {cited.map(({ file, clause, prev, next }, k) => (
                    <div key={clause.id}>
                      {prev && k === 0 && <p className="truncate type-peek text-doc-faint">{ref(prev.id)} {prev.heading} · {prev.text}</p>}
                      <div className="mt-1.5 flex items-baseline gap-2">
                        <span className="type-ref type-ref-cited text-doc-ink">{ref(clause.id)}</span>
                        <span className="type-clause-head text-doc-ink">{clause.heading}</span>
                      </div>
                      <div className="mt-0.5"><Excerpt clause={clause} file={file} r={r} /></div>
                      {next && k === cited.length - 1 && <p className="mt-1.5 truncate type-peek text-doc-faint">{ref(next.id)} {next.heading} · {next.text}</p>}
                    </div>
                  ))}
                  <div className="flex flex-wrap items-center gap-x-3">
                    {r.quotes[0] && <QuoteCheck q={r.quotes[0]} />}
                    <button type="button" onClick={() => setDrawer(true)} className="ml-auto type-small font-medium text-ink-2 underline underline-offset-2 hover:text-ink pointer-coarse:min-h-11">
                      Read it in the full contract
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-4 p-4">
              <p className="text-pretty type-lede">{r.reason}</p>
              <Confidence r={r} />
              {review.explain && (
                <div className="rounded-md bg-sunken p-3.5">
                  <ExplainBody r={r} rule={rule} />
                </div>
              )}
              <div className="-mb-2"><ExplainToggle review={review} /></div>
            </div>

            {/* The decisions stick to the bottom edge while the card scrolls, clear of the home indicator */}
            <div className={`sticky bottom-0 space-y-2 rounded-b-xl border-t border-line bg-surface px-3 pt-1.5 shadow-[0_-8px_24px_-16px_rgba(0,0,0,0.25)] ${SAFE_BOTTOM}`}>
              <div className="flex items-center justify-between">
                <span className="type-small text-muted tabular-nums">{passed ? `Passed rule ${index - flags.length + 1} of ${items.length - flags.length}` : `Flag ${flagNo} of ${flags.length}`}</span>
                <PrevNext review={review} className="-mr-1.5" />
              </div>
              {passed ? (
                <div className="flex items-center justify-between gap-3">
                  <p className="text-ink-2">{r.dependsOnMissing.length ? askFor(r.dependsOnMissing) : "No decision needed."}</p>
                </div>
              ) : (
                <Decisions r={r} review={review} layout="bar" />
              )}
            </div>
          </article>
        </div>
      </main>

      {/* Full contract: a sheet from the bottom */}
      <div
        aria-hidden
        onClick={() => setDrawer(false)}
        className={`fixed inset-0 z-30 bg-scrim transition-opacity motion-reduce:transition-none ${drawer ? "opacity-100" : "pointer-events-none opacity-0"}`}
        style={{ transitionDuration: drawer ? "240ms" : "160ms" }}
      />
      <aside
        aria-label="Full contract"
        role="dialog"
        aria-modal={drawer || undefined}
        inert={!drawer}
        className={`fixed z-40 flex flex-col bg-doc-bg shadow-[0_0_0_1px_rgba(0,0,0,0.06),-16px_0_48px_-12px_rgba(0,0,0,0.2)] transition-[translate] motion-reduce:transition-none inset-x-0 bottom-0 top-[calc(env(safe-area-inset-top,0px)+2.5rem)] rounded-t-2xl ${
          drawer ? "" : "translate-y-[calc(100%+64px)]"
        }`}
        style={{ transitionDuration: drawer ? "280ms" : "180ms", transitionTimingFunction: EASE }}
      >
        <div aria-hidden className="mx-auto mt-2 h-1 w-9 flex-none rounded-full bg-line-2" />
        <div className="flex h-12 flex-none items-center gap-3 border-b border-line pl-4 pr-2">
          <span className="min-w-0 truncate type-sheet-title text-doc-ink">{sample.documents[0].title}</span>
          <button ref={closeBtn} type="button" onClick={() => setDrawer(false)} className="ml-auto inline-flex h-8 flex-none items-center gap-2 rounded-md px-2 text-muted hover:text-ink active:bg-sunken pointer-coarse:h-11 pointer-coarse:px-3">
            Close <Kbd>Esc</Kbd>
          </button>
        </div>
        <div ref={drawerBody} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom,0px))]">
          <MissingDocs run={sample.run} className="type-small" />
          {sample.documents.map((d) => (
            <div key={d.file} className="mt-5 space-y-4">
              {d.clauses.map((c) => (
                <div key={c.id} id={clauseDomId(d.file, c.id)} className="grid grid-cols-[40px_minmax(0,1fr)] gap-x-2">
                  <span className="type-ref type-ref-gutter text-doc-faint">{ref(c.id)}</span>
                  <div>
                    <div className="type-clause-head text-doc-ink">{c.heading}</div>
                    <ClauseText clause={c} file={d.file} current={r} className="mt-0.5 type-clause text-doc-text" />
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}
