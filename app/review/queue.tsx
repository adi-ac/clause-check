"use client";
// Queue, the review screen below 768 wide (review-screen.tsx picks it). One decision at a time: a single
// rule fills the screen as the flag box's card (flag-box.tsx), with the cited clause in context and the
// decisions stuck to the bottom of the card while you read; the full contract is a sheet from the bottom.
// From 768 up the screen is Margin instead.

import { useContext, useEffect, useRef, useState } from "react";
import {
  AppHeader, Chevron, ClauseText, ContractLayoutContext, DECISION_LABEL, SHELL, StateIcon, clauseDomId, clauseRuns, isFlag, ref, stateKind, useScrollToClause,
  type Props, type Review,
} from "./shared.tsx";
import { FlagBox } from "./flag-box.tsx";

const EASE = "cubic-bezier(0.32, 0.72, 0, 1)";

/** One icon per rule, in rule order: the state's icon in its ink, a decided flag in the decided ink (its decision is in
 *  its label), the open rule ringed. */
function Strip({ review }: { review: Review }) {
  return (
    <ol className="flex" aria-label="Rules">
      {review.items.map((x, i) => {
        const d = review.decisions[x.ruleId];
        return (
          <li key={x.ruleId} className="flex flex-1 justify-center">
            <button
              type="button"
              onClick={() => review.select(i)}
              aria-label={`${x.ruleTitle}: ${d ? DECISION_LABEL[d.kind] : x.label}`}
              aria-current={i === review.index || undefined}
              className="group grid w-full place-items-center py-1.5 pointer-coarse:py-[10px]"
            >
              <span className={`grid size-6 place-items-center rounded-full type-ui ${i === review.index ? "outline-2 outline-offset-0 outline-selected" : "group-hover:opacity-70"}`}>
                <StateIcon r={x} className={d && isFlag(x) ? "text-decided-bg" : ""} />
              </span>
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
  const [drawer, setDrawerState] = useState(false);
  const layout = useContext(ContractLayoutContext);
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

  // Escape closes the sheet, as any dialog does. There are no other keyboard shortcuts (Adi, Dec 8).
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setDrawer(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const flagNo = r ? flags.indexOf(r) + 1 : 0;
  const allDone = review.decided === flags.length;
  const passed = r?.state === "passed";

  return (
    <div className={SHELL}>
      <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <AppHeader sample={sample} samples={samples} layout="queue" />
        <div className="mx-auto max-w-[760px] px-3 pb-4 pt-3">
          <Strip review={review} />
          <div className="mt-1 flex items-center justify-between gap-3 type-small text-muted tabular-nums">
            <span>{!r ? `${flags.length} flags · ${items.length - flags.length} passed` : passed ? `Passed rule ${index - flags.length + 1} of ${items.length - flags.length}` : `Flag ${flagNo} of ${flags.length}`}</span>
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

          {r ? (
            <article key={r.ruleId} className="mt-5 rounded-card border border-card-edge bg-surface shadow-card">
              <FlagBox r={r} review={review} playbook={playbook} sample={sample} mode="card" openSheet={() => setDrawer(true)} />
            </article>
          ) : (
            // Nothing open (Dec 10): Queue's "collapsed" state is the list of rules, each a row like Margin's collapsed
            // notes; tapping one opens its card, and the card's header brings the list back.
            <ul className="mt-5 space-y-1.5" aria-label="Rules">
              {items.map((x, i) => (
                <li key={x.ruleId}>
                  <button
                    type="button"
                    aria-expanded={false}
                    onClick={() => review.select(i)}
                    className={`flex min-h-11 w-full items-center gap-(--state-gap-note) rounded-note border border-card-edge bg-surface px-3 py-2 text-left active:bg-sunken ${x.state === "passed" ? "text-muted" : ""}`}
                  >
                    <StateIcon r={x} />
                    <span className="min-w-0 flex-1 truncate font-medium text-ink">{x.ruleTitle}</span>
                    <Chevron up={false} />
                  </button>
                </li>
              ))}
            </ul>
          )}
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
        className={`fixed z-40 flex flex-col bg-doc-bg shadow-sheet transition-[translate] motion-reduce:transition-none inset-x-0 bottom-0 top-[calc(env(safe-area-inset-top,0px)+2.5rem)] rounded-t-2xl ${
          drawer ? "" : "translate-y-[calc(100%+64px)]"
        }`}
        style={{ transitionDuration: drawer ? "280ms" : "180ms", transitionTimingFunction: EASE }}
      >
        <div aria-hidden className="mx-auto mt-2 h-1 w-9 flex-none rounded-full bg-line-2" />
        <div className="flex h-12 flex-none items-center gap-3 border-b border-line pl-4 pr-2">
          <span className="min-w-0 truncate type-sheet-title text-doc-ink">{sample.documents[0].title}</span>
          <button ref={closeBtn} type="button" onClick={() => setDrawer(false)} className="ml-auto inline-flex h-8 flex-none items-center gap-2 rounded-md px-2 text-muted hover:text-ink active:bg-sunken pointer-coarse:h-11 pointer-coarse:px-3">
            Close
          </button>
        </div>
        <div ref={drawerBody} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom,0px))]">
          {sample.documents.map((d, di) => {
            const runs = clauseRuns(d.clauses);
            const h = layout.headings;
            return (
              <div key={d.file} className={`${di ? "mt-5 " : ""}space-y-(--sheet-gap)`}>
                {d.clauses.map((c, ci) => {
                  const run = runs[ci];
                  // The sheet has gaps, not dividers: a direction other than today drops a run's repeated headings
                  // (/proto/sections); "section" puts the run's heading above it.
                  const showHead = h === "today" || h === "dividers" || !run.inRun || (run.first && h !== "section");
                  return (
                    <div key={c.id}>
                      {run.inRun && run.first && h === "section" && (
                        <div className="mb-(--sheet-gap) grid grid-cols-[40px_minmax(0,1fr)] gap-x-2">
                          <span className="type-ref type-ref-gutter text-doc-faint">{run.section ? ref(run.section) : ""}</span>
                          <div className="type-clause-head not-italic text-doc-ink">{c.heading}</div>
                        </div>
                      )}
                      <div id={clauseDomId(d.file, c.id)} className="grid grid-cols-[40px_minmax(0,1fr)] gap-x-2">
                        <span className="type-ref type-ref-gutter text-doc-faint">{ref(c.id)}</span>
                        <div>
                          {showHead && <div className="type-clause-head text-doc-ink">{c.heading}</div>}
                          <ClauseText clause={c} file={d.file} current={r} className={`${showHead ? "mt-(--clause-head-gap-tight) " : ""}type-clause text-doc-text`} />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </aside>
    </div>
  );
}
