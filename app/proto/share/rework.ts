// Prototype only (/proto/share, Dec 21): Northwind reworked so its top reads as a real contract would, the term first
// under natural numbering, in memory only (data/northwind-msa.json, the key and the saved run are unchanged). Two
// layouts:
// - "merged": §1.1 Term and Renewal, one paragraph in place of §3.1 Initial Term and §3.2 Renewal (MERGED_TERM, Adi's
//   wording, Dec 21; reworded in the frame only, so Auto-renewal's underline starts on the clause's second line, not
//   on its third after a paragraph break; both quotes in it stay word for word, and the defined terms stay);
// - "split": §1.1 Initial Term and §1.2 Renewal.
// Then Definitions §2.1 and Access to the Services §3.1; §4 on keep their numbers (sections 1–3 only change places, so
// no number is skipped or repeated that wasn't before). The contract's own words are untouched (none of its clauses
// cites another by number). Every reference follows: each clauseId in the run, and every
// "§n.n" in every string of it, through one map in one pass, so nothing is rewritten twice. Every quote is checked again
// word for word (the pipeline's findQuote) against the reworked clause text. Never merged to main: delete
// app/proto/share before the next merge of refine.

import { findQuote } from "../../../lib/pipeline/quote-check.ts";
import type { Clause, CheckedQuote, ContractDocument, PipelineOutput } from "../../../lib/pipeline/types.ts";

export type Layout = "merged" | "split";
export const LAYOUTS: { id: Layout; label: string }[] = [
  { id: "merged", label: "Term first, merged" },
  { id: "split", label: "Term first, two clauses" },
];

/** Old clause number → new, per layout. */
export function clauseMap(layout: Layout): Record<string, string> {
  return layout === "merged"
    ? { "3.1": "1.1", "3.2": "1.1", "1.1": "2.1", "2.1": "3.1" }
    : { "3.1": "1.1", "3.2": "1.2", "1.1": "2.1", "2.1": "3.1" };
}
/** Old section number → new (a bare "§3" or a section heading's number). */
const SECTIONS: Record<string, string> = { "3": "1", "1": "2", "2": "3" };

/** The merged §1.1, one paragraph (Adi's wording, Dec 21). It holds r1's quote ("automatically renew for successive
 *  twenty-four (24) month periods") and r2's ("at least ninety (90) days before the end of the then-current term") word
 *  for word, and the defined terms §2.1 Definitions uses ("Initial Term", "Renewal Term"). To move the underline to
 *  another line, change only the words before "automatically". */
export const MERGED_TERM =
  "This Agreement begins on the Effective Date and continues for twelve (12) months (the “Initial Term”), and thereafter shall automatically renew for successive twenty-four (24) month periods (each a “Renewal Term”) unless either party gives written notice of non-renewal at least ninety (90) days before the end of the then-current term.";

/** "§3.2" → "§1.2" (or "§1.1"), "§1.1" → "§2.1", …, all in one replace: each match is mapped once from the old text. */
function renumberText(s: string, map: Record<string, string>) {
  return s.replace(/§\s?(\d+(?:\.\d+)*)/g, (whole, n: string) => {
    const to = map[n] ?? (n.includes(".") ? undefined : SECTIONS[n]);
    return to ? whole.replace(n, to) : whole;
  });
}

function reworkClauses(doc: ContractDocument, layout: Layout): ContractDocument {
  const at = (id: string) => doc.clauses.find((c) => c.id === id)!;
  const initial = at("3.1");
  const renewal = at("3.2");
  const term: Clause[] =
    layout === "merged"
      ? [{ ...initial, id: "1.1", heading: "Term and Renewal", text: MERGED_TERM }]
      : [{ ...initial, id: "1.1" }, { ...renewal, id: "1.2" }];
  const rest = doc.clauses
    .filter((c) => c !== initial && c !== renewal)
    .map((c) => ({ ...c, id: clauseMap(layout)[c.id] ?? c.id }));
  return { ...doc, clauses: [...term, ...rest] };
}

/** Every clauseId in the run mapped, every string's "§n.n" renumbered, walking the whole object. */
function renumberDeep<T>(x: T, map: Record<string, string>): T {
  if (typeof x === "string") return renumberText(x, map) as T;
  if (Array.isArray(x)) return x.map((y) => renumberDeep(y, map)) as T;
  if (x && typeof x === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(x)) out[k] = k === "clauseId" && typeof v === "string" ? (map[v] ?? v) : renumberDeep(v, map);
    return out as T;
  }
  return x;
}

export interface QuoteFailure {
  ruleId: string;
  clauseId: string;
  text: string;
}

export function rework<S extends { documents: ContractDocument[]; run: PipelineOutput }>(sample: S, layout: Layout): { sample: S; failures: QuoteFailure[] } {
  const map = clauseMap(layout);
  const documents = sample.documents.map((d) => reworkClauses(d, layout));
  const run = renumberDeep(sample.run, map);
  // The quote check again, word for word, against the reworked text: a verified quote that's no longer found is marked
  // unverified (and reported), never shown as matching.
  const failures: QuoteFailure[] = [];
  const check = (q: CheckedQuote, ruleId: string): CheckedQuote => {
    if (q.check !== "verified") return q;
    const clause = documents.find((d) => d.file === q.file)?.clauses.find((c) => c.id === q.clauseId);
    const m = clause ? findQuote(clause.text, q.text) : { found: false as const };
    if (m.found) return { ...q, text: m.original };
    failures.push({ ruleId, clauseId: q.clauseId, text: q.text });
    return { ...q, check: "unverified", failure: `Not found word for word in the reworked §${q.clauseId}.` };
  };
  run.results = run.results.map((r) => ({ ...r, quotes: r.quotes.map((q) => check(q, r.ruleId)) }));
  run.documentScopes = run.documentScopes.map((d) => ({
    ...d,
    subjects: d.subjects.map((x) => (x.quote ? { ...x, quote: check(x.quote, `scope of ${d.document}`) } : x)),
  }));
  return { sample: { ...sample, documents, run }, failures };
}
