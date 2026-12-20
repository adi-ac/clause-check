// The order of the notes on the page, and the note a decision moves on to (Dec 20). Plain code, no DOM, so both views
// can use it and test/… can check it on every saved run (note-order.test.ts).

import { normalize } from "../../lib/pipeline/quote-check.ts";
import type { ContractDocument, RuleResult } from "../../lib/pipeline/types.ts";

/** A rule that needs a decision: flagged or not found (passed rules have no decision buttons). */
export function isFlag(r: RuleResult) {
  return r.state !== "passed";
}

/** Flags first (rule order), then passed rules: the review's `items`, the order Queue's carousel and chevrons walk. */
export function orderResults(results: RuleResult[]) {
  const byNum = (a: RuleResult, b: RuleResult) => Number(a.ruleId.slice(1)) - Number(b.ruleId.slice(1));
  return [...results.filter(isFlag).sort(byNum), ...results.filter((r) => !isFlag(r)).sort(byNum)];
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

/** The order Margin's notes column stacks its notes in, top to bottom, by the line each note sits on: a rule whose cited
 *  clause isn't in the contract at the top (Margin can't place it, so it sits at the column's top), then every rule no
 *  clause addresses (beside the parties line), then the rest by their cited quote (the primary one, else the first): its
 *  document, its clause, then where the quote starts in the clause (a quote not found in the text sits on the clause's
 *  heading, before its text). Notes on the same place keep `items`' order (flags first, then passed, each by rule
 *  number). Margin draws its notes in this order, so where two land on one line its stacking agrees. */
export function noteOrder(documents: ContractDocument[], items: RuleResult[]): RuleResult[] {
  const where = new Map<string, [number, number]>();
  documents.forEach((d, di) => d.clauses.forEach((c, ci) => where.set(`${d.file}#${c.id}`, [di, ci])));
  const key = (r: RuleResult): number[] => {
    const q = r.quotes.find((x) => x.role === "primary") ?? r.quotes[0];
    if (!q) return [1];
    const at = where.get(`${q.file}#${q.clauseId}`);
    if (!at) return [0];
    const clause = documents[at[0]].clauses[at[1]];
    return [2, at[0], at[1], locate(clause.text, q.text)?.[0] ?? -1];
  };
  const keyed = items.map((r, i) => ({ r, i, k: key(r) }));
  keyed.sort((a, b) => {
    for (let j = 0; j < Math.max(a.k.length, b.k.length); j++) {
      const d = (a.k[j] ?? 0) - (b.k[j] ?? 0);
      if (d) return d;
    }
    return a.i - b.i;
  });
  return keyed.map((x) => x.r);
}

/** The note a decision on `fromRule` moves on to, walking `order`: the next one below that needs a decision and has
 *  none (in `after`, the decisions with this one made), else the first such from the top; undefined when none is left. */
export function nextUndecided(order: RuleResult[], fromRule: string, after: Record<string, unknown>): RuleResult | undefined {
  const start = order.findIndex((r) => r.ruleId === fromRule);
  for (let k = 1; k <= order.length; k++) {
    const r = order[(start + k) % order.length];
    if (isFlag(r) && !after[r.ruleId]) return r;
  }
  return undefined;
}
