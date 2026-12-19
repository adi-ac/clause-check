// Compare pipeline runs with the answer key and list every difference.
//   node scripts/compare.ts [run.json ...] [--key data/northwind-expected.json] [--prose]
// With several runs, it also says whether each rule's state and route are stable.
// ✗ marks a decisive difference (state, route, passed-dependency label, clause, failed quote check);
// · marks a minor one (other words from the key's clause, confidence, documents named when the route agrees).
// Prose (reason, explain, basis wording) isn't compared; --prose prints it side by side.

import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { documentKind } from "../lib/pipeline/missing-documents.ts";
import { findQuote, normalize } from "../lib/pipeline/quote-check.ts";
import { confidenceBand, suggestRoute } from "../lib/pipeline/routing.ts";
import type { ContractDocument, PipelineOutput, Route, RuleResult, RuleState } from "../lib/pipeline/types.ts";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    key: { type: "string", default: "data/northwind-expected.json" },
    contract: { type: "string", default: "data/northwind-msa.json" },
    prose: { type: "boolean", default: false },
  },
});
const runPaths = positionals.length ? positionals : ["runs/northwind-msa.results.json"];

interface KeyItem {
  rule: string;
  status: "flag" | "pass";
  clause: string | null;
  quote: string | null;
  confidence: number;
  basis: string;
  reason: string;
  explain?: string;
  /** Missing documents that could change the answer. Keys that list them win over reading the basis. */
  dependsOn?: string[];
}

const answerKey = JSON.parse(await readFile(values.key, "utf8")) as { flags: KeyItem[]; passed: KeyItem[] };
const contract = JSON.parse(await readFile(values.contract, "utf8")) as ContractDocument;
const runs = await Promise.all(runPaths.map(async (p) => JSON.parse(await readFile(p, "utf8")) as PipelineOutput));

const keyByRule = new Map(([...answerKey.flags, ...answerKey.passed]).map((k) => [k.rule, k]));
const ruleIds = [...new Set([...keyByRule.keys(), ...runs.flatMap((r) => r.results.map((x) => x.ruleId))])].sort(
  (a, b) => Number(a.slice(1)) - Number(b.slice(1)),
);

// Missing documents a piece of text names: "Exhibits B and C" -> Exhibit B, Exhibit C.
function documentsNamed(text: string): string[] {
  const names = new Set<string>();
  for (const m of text.matchAll(/\b(Exhibit|Schedule|Appendix|Annex)s?\s+[A-Z0-9]{1,2}(?:\s*(?:,|and|&)\s*[A-Z0-9]{1,2})*/g)) {
    for (const id of m[0].replace(/^\S+\s+/, "").split(/\s*(?:,|and|&)\s*/)) {
      if (/^[A-Z0-9]{1,2}$/.test(id)) names.add(`${m[1]} ${id}`);
    }
  }
  if (/\bOrder Form/.test(text)) names.add("Order Form");
  return [...names].sort();
}

// The key has no state or route fields. Read them off its data the way the pipeline would:
// clause null means not found. Dependencies come from the key's dependsOn when it lists them
// (the public agreements' keys do); otherwise every missing document its basis names counts.
interface KeyView { state: RuleState; dependsOn: string[]; route: Route | null; label: string; item: KeyItem }
function keyView(k: KeyItem): KeyView {
  const state: RuleState = k.status === "pass" ? "passed" : k.clause === null ? "not_found" : "flagged";
  const dependsOn = k.dependsOn ? [...k.dependsOn].sort() : documentsNamed(k.basis);
  const route = suggestRoute({ state, dependsOnMissing: dependsOn, hasStandardFix: true, quoteFailed: false, conflict: false }).route;
  const label = state === "passed" && dependsOn.length ? `Passed, depends on ${dependsOn.join(" and ")} (not uploaded)` : "";
  return { state, dependsOn, route, label, item: k };
}

function compareQuote(expected: string | null, actual: string | null): { detail: string; minor: boolean } | null {
  if (expected === null && actual === null) return null;
  if (expected === null) return { detail: `key has no quote; run quotes “${actual}”`, minor: false };
  if (actual === null) return { detail: `key quotes “${expected}”; run has no quote`, minor: false };
  const e = normalize(expected).text;
  const a = normalize(actual).text;
  if (e === a) return null;
  if (a.includes(e)) return { detail: `run quotes a wider span. Key: “${expected}” · Run: “${actual}”`, minor: true };
  if (e.includes(a)) return { detail: `run quotes a narrower span. Key: “${expected}” · Run: “${actual}”`, minor: true };
  return { detail: `different words. Key: “${expected}” · Run: “${actual}”`, minor: false };
}

type Diff = { field: string; detail: string; minor: boolean };

function diffRule(k: KeyView | undefined, a: RuleResult | undefined): Diff[] {
  if (!k) return [{ field: "rule", detail: "in the run but not in the key", minor: false }];
  if (!a) return [{ field: "rule", detail: "in the key but missing from the run (no state: blocker)", minor: false }];
  const diffs: Diff[] = [];
  const e = k.item;

  if (k.state !== a.state) diffs.push({ field: "state", detail: `key ${k.state}, run ${a.state}`, minor: false });
  if (k.route !== a.suggestedRoute) {
    const why = a.suggestedRoute === "counsel" ? ` (${a.routeReasons.join(" ")})` : "";
    diffs.push({ field: "route", detail: `key ${k.route ?? "none"}, run ${a.suggestedRoute ?? "none"}${why}`, minor: false });
  }
  if (a.label === "Needs your judgment") {
    const failures = a.quotes.filter((q) => q.check === "unverified").map((q) => q.failure ?? "unverified");
    diffs.push({ field: "quote check", detail: `failed: ${failures.join(" ") || "no quote given"}`, minor: false });
  }

  const primary = a.quotes.find((q) => q.role === "primary") ?? a.quotes[0];
  const aClause = primary?.clauseId ?? null;
  if (e.clause !== aClause) diffs.push({ field: "clause", detail: `key §${e.clause ?? "none"}, run §${aClause ?? "none"}`, minor: false });
  // A verified quote from the key's clause matches; different words there are a minor difference.
  // A different clause or a failed check stays decisive (both reported above).
  const q = compareQuote(e.quote, primary?.text ?? null);
  const sameClauseVerified = primary !== undefined && primary.check === "verified" && primary.clauseId === e.clause;
  if (q) diffs.push({ field: "quote", detail: q.detail, minor: q.minor || sameClauseVerified });
  if (a.quotes.length > 1) diffs.push({ field: "quotes", detail: `run gives ${a.quotes.length} quotes; key gives 1`, minor: true });

  const aDeps = [...a.dependsOnMissing].sort();
  // Two spellings of one document are the same dependency ("DPA" in the key, "Data Processing Addendum" in the run).
  if (kinds(k.dependsOn) !== kinds(aDeps)) {
    // On a passed rule this changes the label the reviewer sees ("Passed, depends on …"), so it counts.
    diffs.push({
      field: "depends on missing documents",
      detail: `key ${k.dependsOn.join(", ") || "none"}, run ${aDeps.join(", ") || "none"}${k.state === "passed" ? " (changes the passed label)" : k.route === a.suggestedRoute ? " (route agrees)" : ""}`,
      minor: k.state !== "passed" && k.route === a.suggestedRoute,
    });
  }
  const eBand = confidenceBand(e.confidence);
  if (eBand !== a.confidence.band) {
    diffs.push({ field: "confidence", detail: `key ${eBand} (${e.confidence}), run ${a.confidence.band} (${a.confidence.score})`, minor: true });
  } else if (e.confidence !== a.confidence.score) {
    diffs.push({ field: "confidence", detail: `key ${e.confidence}, run ${a.confidence.score} (same band)`, minor: true });
  }
  return diffs;
}

const out: string[] = [];
out.push(`Answer key: ${values.key}`);
for (const k of keyByRule.values()) {
  if (!k.quote || !k.clause) continue;
  const clause = contract.clauses.find((c) => c.id === k.clause);
  if (!clause || !findQuote(clause.text, k.quote).found) {
    out.push(`Warning: the key's quote for ${k.rule} fails the word-for-word check against §${k.clause}.`);
  }
}

runs.forEach((run, i) => {
  out.push("");
  out.push(`=== Run ${i + 1}: ${runPaths[i]} (${run.analyzer}, ${run.ranAt})`);
  out.push(`Missing documents found before analysis: ${run.missingDocuments.map((m) => m.name).join(", ") || "none"}`);
  for (const s of run.documentScopes ?? []) {
    const subjects = (s.subjects ?? []).map((x) => `${x.subject} (§${x.quote.clauseId})`).join(", ") || "no subject";
    out.push(`  ${s.document}: ${subjects} → could change ${s.affects.map((a) => a.ruleId).join(", ") || "no rule"}`);
  }
  let match = 0, minorOnly = 0, decisive = 0;
  for (const id of ruleIds) {
    const k = keyByRule.get(id);
    const a = run.results.find((r) => r.ruleId === id);
    const diffs = diffRule(k && keyView(k), a);
    const major = diffs.filter((d) => !d.minor).length;
    if (!diffs.length) match++; else if (!major) minorOnly++; else decisive++;
    const status = !diffs.length ? "matches" : !major ? "matches, minor differences" : `${major} decisive difference(s)`;
    out.push(`${id.padEnd(4)} ${a?.ruleTitle ?? id} — ${status}`);
    for (const d of diffs) out.push(`     ${d.minor ? "·" : "✗"} ${d.field}: ${d.detail}`);
    if (values.prose && k && a) {
      out.push(`     key reason:  ${k.reason}`);
      out.push(`     run reason:  ${a.reason}`);
      out.push(`     key basis:   ${k.basis}`);
      out.push(`     run basis:   ${a.confidence.basis}`);
      for (const c of a.missingDocumentChecks ?? []) out.push(`     run check:   ${c.document}: ${c.couldChange ? "could change" : "no"}. ${c.reason}`);
      if (k.explain) out.push(`     key explain: ${k.explain}`);
      out.push(`     run explain: ${a.explain}`);
    }
  }
  out.push(`${ruleIds.length} rules: ${match} match, ${minorOnly} match with minor differences, ${decisive} with decisive differences.`);
});

if (runs.length > 1) {
  out.push("");
  out.push(`=== State and route across ${runs.length} runs`);
  const fmt = (state?: string, route?: string | null, deps: string[] = []) =>
    `${state ?? "—"}${route ? ` → ${route}` : ""}${state === "passed" && deps.length ? ` (depends on ${kinds(deps)})` : ""}`;
  out.push(["rule", "key", ...runs.map((_, i) => `run ${i + 1}`), "stable", "matches key"].join(" | "));
  let stableAll = true, matchAll = true;
  for (const id of ruleIds) {
    const k = keyByRule.get(id);
    const kv = k && keyView(k);
    const cells = runs.map((r) => {
      const a = r.results.find((x) => x.ruleId === id);
      return fmt(a?.state, a?.suggestedRoute, a ? [...a.dependsOnMissing].sort() : []);
    });
    const stable = cells.every((c) => c === cells[0]);
    const matches = Boolean(kv) && cells.every((c) => c === fmt(kv!.state, kv!.route, kv!.dependsOn));
    stableAll &&= stable;
    matchAll &&= matches;
    out.push([id, kv ? fmt(kv.state, kv.route, kv.dependsOn) : "—", ...cells, stable ? "yes" : "NO", matches ? "yes" : "NO"].join(" | "));
  }
  out.push(`Every rule's state and route stable across runs: ${stableAll ? "yes" : "no"}. All match the key: ${matchAll ? "yes" : "no"}.`);
}

out.push("");
out.push("Not compared: wording of reason, explain and basis (--prose shows them side by side).");
console.log(out.join("\n"));

/** Dependencies as their documents' kinds, sorted and joined, so spellings of one document compare equal. */
function kinds(names: string[]): string {
  return [...new Set(names.map(documentKind))].sort().join(", ");
}
