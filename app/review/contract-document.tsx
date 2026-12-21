"use client";
// The contract as a document: its title, the parties line, then every clause with its § number and heading, a run's
// section heading once above it, its paragraphs, the hairlines between clauses and the spacing roles. Margin's page
// (from 744 wide) and the phone's contract sheet both draw it with this one component (Dec 11), so they can't drift.
// `current` is the open rule: its cited § numbers are set heavier and its quotes underlined; the sheet passes none,
// so it shows the contract as it is.

import type { RuleResult } from "../../lib/pipeline/types.ts";
import { ClauseText, clauseDomId, clauseRuns, ref, unnumbered, type Props } from "./shared.tsx";

export function ContractDocument({ sample, current: r }: { sample: Props["sample"]; current?: RuleResult }) {
  return (
    <>
      {/* No divider under the parties line: 40px of space to the first clause (Adi's pick, Dec 10). */}
      <header className="pt-(--doc-page-top) pb-(--parties-space)">
        <h1 className="text-balance type-title text-doc-ink">{sample.documents[0].title}</h1>
        {sample.documents[0].parties && <p data-parties className="mt-(--doc-parties-gap) text-(length:--parties-size) leading-(--parties-leading) text-muted">{sample.documents[0].parties}</p>}
      </header>

      {sample.documents.map((d, di) => {
        const runs = clauseRuns(d.clauses);
        return d.clauses.map((c, ci) => {
          const cited = !!r?.quotes.some((q) => q.file === d.file && q.clauseId === c.id);
          const run = runs[ci];
          // A hairline above every clause but the first and those inside a run, which are --run-gap apart.
          const top = di === 0 && ci === 0 ? "none" : run.inRun && !run.first ? "space" : "rule";
          return (
            <div
              key={d.file + c.id}
              id={clauseDomId(d.file, c.id)}
              data-anchor={`${d.file}#${c.id}`}
              className={`scroll-mt-4 pb-(--clause-above) ${top === "rule" ? "border-t border-hairline pt-(--clause-below)" : ""} ${top === "space" ? "mt-[calc(var(--run-gap)-var(--clause-above))]" : ""}`}
            >
              {run.inRun && run.first && (
                // The run's heading, once, above it: "§14 Definitions", italic like a clause's own heading (since Dec 19).
                <div className="mb-(--run-gap) flex items-baseline gap-2">
                  {run.section && <span className="shrink-0 type-ref text-doc-faint">{ref(run.section)}</span>}
                  <span className="type-section-head text-doc-ink">{c.heading}</span>
                </div>
              )}
              {/* A Preamble or a Note has no number: its italic heading alone, nothing in the number's place. In a
                  run, the § number alone. */}
              <div data-clause-head className="flex items-baseline gap-2">
                {!unnumbered(c) && <span className={`shrink-0 type-ref ${cited ? "type-ref-cited text-doc-ink" : "text-doc-faint"}`}>{ref(c.id)}</span>}
                {!run.inRun && <span className="type-clause-head text-doc-ink">{c.heading}</span>}
              </div>
              {/* 12px under a clause's own heading; 8 under a run's § number alone (Adi's pick, Dec 10, /proto/space). */}
              <ClauseText clause={c} file={d.file} current={r} className={`${run.inRun ? "mt-(--clause-head-gap)" : "mt-(--clause-head-gap-solo)"} type-clause text-doc-text`} />
            </div>
          );
        });
      })}
    </>
  );
}
