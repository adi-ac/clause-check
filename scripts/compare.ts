// Compare a pipeline run with the answer key and list every difference.
//   node scripts/compare.ts [results.json] [expected.json] [--prose]
// Structural fields are compared. Prose (reason, explain, basis wording) isn't
// scored; --prose prints it side by side for reading.

import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { normalize, findQuote } from "../lib/pipeline/quote-check.ts";
import { confidenceBand, suggestRoute } from "../lib/pipeline/routing.ts";
import type { ContractDocument, PipelineOutput, RuleResult, RuleState } from "../lib/pipeline/types.ts";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    prose: { type: "boolean", default: false },
    contract: { type: "string", default: "data/northwind-msa.json" },
  },
});
const resultsPath = positionals[0] ?? "runs/northwind-msa.results.json";
const expectedPath = positionals[1] ?? "data/northwind-expected.json";

interface ExpectedItem {
  rule: string;
  status: "flag" | "pass";
  clause: string | null;
  quote: string | null;
  confidence: number;
  basis: string;
  reason: string;
  explain?: string;
}

const run = JSON.parse(await readFile(resultsPath, "utf8")) as PipelineOutput;
const key = JSON.parse(await readFile(expectedPath, "utf8")) as { flags: ExpectedItem[]; passed: ExpectedItem[] };
const contract = JSON.parse(await readFile(values.contract, "utf8")) as ContractDocument;

const expectedByRule = new Map<string, ExpectedItem>();
for (const item of [...key.flags, ...key.passed]) expectedByRule.set(item.rule, item);
const actualByRule = new Map<string, RuleResult>(run.results.map((r) => [r.ruleId, r]));

function expectedState(e: ExpectedItem): RuleState {
  if (e.status === "pass") return "passed";
  return e.clause === null ? "not_found" : "flagged";
}

// Names of documents mentioned in a piece of text: "Exhibits B and C" -> Exhibit B, Exhibit C.
function documentsNamed(text: string): string[] {
  const names = new Set<string>();
  for (const m of text.matchAll(/\b(Exhibit|Schedule|Appendix|Annex)s?\s+([A-Z0-9]{1,2})(?:\s*(?:,|and|&)\s*([A-Z0-9]{1,2}))*/g)) {
    const kind = m[1];
    for (const id of m[0].replace(/^\S+\s+/, "").split(/\s*(?:,|and|&)\s*/)) {
      if (/^[A-Z0-9]{1,2}$/.test(id)) names.add(`${kind} ${id}`);
    }
  }
  if (/\bOrder Form/.test(text)) names.add("Order Form");
  return [...names].sort();
}

function compareQuote(expected: string | null, actual: string | null): string | null {
  if (expected === null && actual === null) return null;
  if (expected === null) return `answer key has no quote; run quotes “${actual}”`;
  if (actual === null) return `answer key quotes “${expected}”; run has no quote`;
  const e = normalize(expected).text;
  const a = normalize(actual).text;
  if (e === a) return null;
  if (a.includes(e)) return `run quotes a wider span. Key: “${expected}” · Run: “${actual}”`;
  if (e.includes(a)) return `run quotes a narrower span. Key: “${expected}” · Run: “${actual}”`;
  return `different words. Key: “${expected}” · Run: “${actual}”`;
}

type Diff = { field: string; detail: string; minor?: boolean };

const ruleIds = [...new Set([...expectedByRule.keys(), ...actualByRule.keys()])].sort(
  (a, b) => Number(a.slice(1)) - Number(b.slice(1)),
);

let matching = 0;
let differing = 0;
let minorOnly = 0;
const lines: string[] = [];

lines.push(`Run:        ${resultsPath} (${run.analyzer}, ${run.ranAt})`);
lines.push(`Answer key: ${expectedPath}`);
lines.push(`Missing documents found before analysis: ${run.missingDocuments.map((m) => m.name).join(", ") || "none"}`);

// The answer key's own quotes should pass the same check the pipeline applies.
for (const e of expectedByRule.values()) {
  if (!e.quote || !e.clause) continue;
  const clause = contract.clauses.find((c) => c.id === e.clause);
  if (!clause || !findQuote(clause.text, e.quote).found) {
    lines.push(`Warning: the answer key's quote for ${e.rule} doesn't pass the word-for-word check against §${e.clause}.`);
  }
}
lines.push("");

for (const id of ruleIds) {
  const e = expectedByRule.get(id);
  const a = actualByRule.get(id);
  const diffs: Diff[] = [];

  if (!e) diffs.push({ field: "rule", detail: "in the run but not in the answer key" });
  if (!a) diffs.push({ field: "rule", detail: "in the answer key but missing from the run (no state: blocker)" });

  if (e && a) {
    const eState = expectedState(e);
    if (eState !== a.state) diffs.push({ field: "state", detail: `key ${eState}, run ${a.state}` });

    if (a.label === "Needs your judgment") {
      const failures = a.quotes.filter((q) => q.check === "unverified").map((q) => q.failure ?? "unverified");
      diffs.push({ field: "quote check", detail: `run quote failed the check: ${failures.join(" ") || "no quote given"}` });
    }

    const primary = a.quotes.find((q) => q.role === "primary") ?? a.quotes[0];
    const aClause = primary?.clauseId ?? null;
    if (e.clause !== aClause) diffs.push({ field: "clause", detail: `key §${e.clause ?? "none"}, run §${aClause ?? "none"}` });

    const quoteDiff = compareQuote(e.quote, primary?.text ?? null);
    if (quoteDiff) diffs.push({ field: "quote", detail: quoteDiff, minor: quoteDiff.startsWith("run quotes a wider") || quoteDiff.startsWith("run quotes a narrower") });
    if (a.quotes.length > 1) diffs.push({ field: "quotes", detail: `run gives ${a.quotes.length} quotes; key gives 1` });

    const eBand = confidenceBand(e.confidence);
    if (eBand !== a.confidence.band) {
      diffs.push({ field: "confidence band", detail: `key ${eBand} (${e.confidence}), run ${a.confidence.band} (${a.confidence.score})` });
    } else if (e.confidence !== a.confidence.score) {
      diffs.push({ field: "confidence score", detail: `key ${e.confidence}, run ${a.confidence.score} (same band)`, minor: true });
    }

    // The key has no route field; derive it with the same routing rules (matches BRIEF.md's Northwind key).
    const eRoute = suggestRoute({
      state: eState,
      band: eBand,
      dependsOnMissing: [],
      hasStandardFix: true,
      quoteFailed: false,
      conflict: false,
    }).route;
    if (eRoute !== a.suggestedRoute) {
      diffs.push({
        field: "route",
        detail: `key ${eRoute ?? "none"}, run ${a.suggestedRoute ?? "none"}${a.suggestedRoute === "counsel" ? ` (${a.routeReasons.join(" ")})` : ""}`,
      });
    }

    // The key has no dependency field; every missing document its basis names is one it leans on.
    // The run's side is its structured dependsOnMissing, not its prose, which also names documents to rule them out.
    const eDocs = documentsNamed(e.basis);
    const aDocs = [...a.dependsOnMissing].sort();
    if (eDocs.join() !== aDocs.join()) {
      diffs.push({
        field: "depends on missing documents",
        detail: `key ${eDocs.join(", ") || "none"}, run ${aDocs.join(", ") || "none"}`,
      });
    }
  }

  const major = diffs.filter((d) => !d.minor);
  if (diffs.length === 0) matching++;
  else if (major.length === 0) minorOnly++;
  else differing++;

  const title = a?.ruleTitle ?? id;
  const status = diffs.length === 0 ? "matches" : major.length === 0 ? "matches, minor differences" : `${major.length} difference(s)`;
  lines.push(`${id.padEnd(4)} ${title} — ${status}`);
  for (const d of diffs) lines.push(`     ${d.minor ? "·" : "✗"} ${d.field}: ${d.detail}`);

  if (values.prose && e && a) {
    lines.push(`     key reason:  ${e.reason}`);
    lines.push(`     run reason:  ${a.reason}`);
    lines.push(`     key basis:   ${e.basis}`);
    lines.push(`     run basis:   ${a.confidence.basis}`);
    if (e.explain) lines.push(`     key explain: ${e.explain}`);
    lines.push(`     run explain: ${a.explain}`);
  }
}

lines.push("");
lines.push(`${ruleIds.length} rules: ${matching} match, ${minorOnly} match with minor differences (· quote span or score within the same band), ${differing} differ (✗).`);
lines.push("Not compared: wording of reason, explain and basis (use --prose to read them side by side).");
console.log(lines.join("\n"));
