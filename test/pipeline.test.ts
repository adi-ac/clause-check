import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { findMissingDocuments } from "../lib/pipeline/missing-documents.ts";
import { findQuote } from "../lib/pipeline/quote-check.ts";
import { confidenceBand, suggestRoute } from "../lib/pipeline/routing.ts";
import type { Analyzer } from "../lib/analyzers/analyzer.ts";
import { CoverageError, runPipeline } from "../lib/pipeline/run.ts";
import type { ContractDocument, ModelFinding, Playbook } from "../lib/pipeline/types.ts";

const northwind = JSON.parse(readFileSync("data/northwind-msa.json", "utf8")) as ContractDocument;
const clause = (id: string) => northwind.clauses.find((c) => c.id === id)!.text;

test("an exact quote verifies and returns the contract's own text", () => {
  const m = findQuote(clause("3.2"), "automatically renew for successive twenty-four (24) month periods");
  assert.deepEqual(m, { found: true, original: "automatically renew for successive twenty-four (24) month periods" });
});

test("straight quotes match curly ones, and the curly original is shown", () => {
  const m = findQuote(clause("3.2"), `(each a "Renewal Term")`);
  assert.deepEqual(m, { found: true, original: "(each a “Renewal Term”)" });
});

test("whitespace, line breaks and line-end hyphenation are ignored", () => {
  const source = "Provider may modify these Terms from time to time by post-\n   ing the updated   Terms.";
  const m = findQuote(source, "time by posting the updated Terms");
  assert.deepEqual(m, { found: true, original: "time by post-\n   ing the updated   Terms" });
});

test("a changed word, number or dropped bracket fails", () => {
  assert.equal(findQuote(clause("3.2"), "successive twenty-four month periods").found, false);
  assert.equal(findQuote(clause("3.2"), "successive twelve (12) month periods").found, false);
  assert.equal(findQuote(clause("4.2"), "within thirty days of the invoice date").found, false);
  assert.equal(findQuote(clause("4.2"), "").found, false);
});

test("case and ordinary hyphens still count", () => {
  assert.equal(findQuote(clause("3.2"), "Automatically renew").found, false);
  assert.equal(findQuote(clause("3.2"), "twentyfour (24)").found, false);
});

test("Northwind: Exhibits B and C and the Order Form are referenced, not uploaded", () => {
  const missing = findMissingDocuments({ documents: [northwind] });
  assert.deepEqual(missing.map((m) => m.name), ["Exhibit B", "Exhibit C", "Order Form"]);
  assert.deepEqual(missing[0].mentionedIn, [{ file: "Northwind_MSA_2026.pdf", clauseId: "6.1" }]);
});

test("an uploaded exhibit is not listed as missing", () => {
  const exhibitB: ContractDocument = { file: "Exhibit_B_SLA.pdf", title: "Exhibit B Service Levels", clauses: [{ id: "1", heading: "Credits", text: "Credits apply." }] };
  const missing = findMissingDocuments({ documents: [northwind, exhibitB] });
  assert.deepEqual(missing.map((m) => m.name), ["Exhibit C", "Order Form"]);
});

test("confidence bands: High 85+, Medium 65–84, Low under 65", () => {
  assert.equal(confidenceBand(85), "High");
  assert.equal(confidenceBand(84), "Medium");
  assert.equal(confidenceBand(65), "Medium");
  assert.equal(confidenceBand(64), "Low");
});

const base = { dependsOnMissing: [], hasStandardFix: true, quoteFailed: false, conflict: false };

test("routing: a flag with a verified quote, no missing dependency and a fix goes to the reviewer", () => {
  assert.equal(suggestRoute({ ...base, state: "flagged" }).route, "handle");
});

test("routing: each counsel condition sends the flag to counsel", () => {
  assert.equal(suggestRoute({ ...base, state: "not_found" }).route, "counsel");
  assert.equal(suggestRoute({ ...base, state: "flagged", dependsOnMissing: ["Exhibit C"] }).route, "counsel");
  assert.equal(suggestRoute({ ...base, state: "flagged", hasStandardFix: false }).route, "counsel");
  assert.equal(suggestRoute({ ...base, state: "flagged", quoteFailed: true }).route, "counsel");
  assert.equal(suggestRoute({ ...base, state: "flagged", conflict: true }).route, "counsel");
});

test("routing: the confidence percentage isn't an input", () => {
  // RoutingInput has no score or band, so a 40% flag and a 99% flag route alike.
  // @ts-expect-error band is not a routing input
  assert.equal(suggestRoute({ ...base, state: "flagged", band: "Low" }).route, "handle");
});

test("routing: a passed rule needs no decision unless its quote failed or documents conflict", () => {
  assert.equal(suggestRoute({ ...base, state: "passed" }).route, null);
  assert.equal(suggestRoute({ ...base, state: "passed", dependsOnMissing: ["Exhibit B"] }).route, null);
  assert.equal(suggestRoute({ ...base, state: "passed", quoteFailed: true }).route, "counsel");
  assert.equal(suggestRoute({ ...base, state: "passed", conflict: true }).route, "counsel");
});

// ---- The pipeline end to end, with a stub in place of the model ----

const playbook = JSON.parse(readFileSync("data/playbook.json", "utf8")) as Playbook;
const MISSING = ["Exhibit B", "Exhibit C", "Order Form"];
const no = (document: string) => ({ document, couldChange: false, reason: "Nothing connects it to this rule." });

function finding(ruleId: string, overrides: Partial<ModelFinding> = {}): ModelFinding {
  return {
    ruleId,
    state: "flagged",
    quotes: [{ file: "Northwind_MSA_2026.pdf", clauseId: "3.2", quote: "twenty-four (24) month periods", role: "primary" }],
    confidence: 90,
    basis: "Stated plainly.",
    reason: "It breaks the rule.",
    explain: "It matters.",
    missingDocumentChecks: MISSING.map(no),
    conflict: false,
    ...overrides,
  };
}

/** Answers each call from a queue of finding lists, recording which rules it was asked for. */
function stubAnalyzer(responses: ((ruleIds: string[]) => ModelFinding[])[]): Analyzer & { asked: string[][] } {
  const asked: string[][] = [];
  return {
    id: "stub",
    asked,
    async analyze(req) {
      const ids = req.rules.map((r) => r.id);
      asked.push(ids);
      return { findings: responses[asked.length - 1](ids), servedBy: "stub" };
    },
  };
}

test("pipeline: a yes from a missing-document check sends the flag to counsel, whatever the confidence", async () => {
  const analyzer = stubAnalyzer([
    (ids) => ids.map((id) =>
      id === "r7"
        ? finding(id, { confidence: 97, missingDocumentChecks: [no("Exhibit B"), { document: "Exhibit C", couldChange: true, reason: "§8.1 puts data protection terms there." }, no("Order Form")] })
        : finding(id, { confidence: 40 }),
    ),
  ]);
  const out = await runPipeline({ documents: [northwind] }, playbook, analyzer);
  const r7 = out.results.find((r) => r.ruleId === "r7")!;
  assert.deepEqual(r7.dependsOnMissing, ["Exhibit C"]);
  assert.equal(r7.suggestedRoute, "counsel");
  const r1 = out.results.find((r) => r.ruleId === "r1")!;
  assert.equal(r1.confidence.band, "Low");
  assert.equal(r1.suggestedRoute, "handle");
});

test("pipeline: a finding that skips a missing document is asked again", async () => {
  const analyzer = stubAnalyzer([
    (ids) => ids.map((id) => (id === "r5" ? finding(id, { missingDocumentChecks: [no("Exhibit B"), no("Order Form")] }) : finding(id))),
    (ids) => ids.map((id) => finding(id)),
  ]);
  const out = await runPipeline({ documents: [northwind] }, playbook, analyzer);
  assert.deepEqual(analyzer.asked[1], ["r5"]);
  assert.equal(out.results.length, 10);
});

test("pipeline: a rule still without a valid finding after the retry fails the run", async () => {
  const analyzer = stubAnalyzer([
    (ids) => ids.filter((id) => id !== "r9").map((id) => finding(id)),
    () => [],
  ]);
  await assert.rejects(runPipeline({ documents: [northwind] }, playbook, analyzer), CoverageError);
});

test("pipeline: a quote that isn't word for word becomes Needs your judgment and goes to counsel", async () => {
  const analyzer = stubAnalyzer([
    (ids) => ids.map((id) =>
      id === "r2"
        ? finding(id, { quotes: [{ file: "Northwind_MSA_2026.pdf", clauseId: "3.2", quote: "at least 90 days before", role: "primary" }] })
        : finding(id),
    ),
  ]);
  const out = await runPipeline({ documents: [northwind] }, playbook, analyzer);
  const r2 = out.results.find((r) => r.ruleId === "r2")!;
  assert.equal(r2.label, "Needs your judgment");
  assert.equal(r2.quotes[0].check, "unverified");
  assert.equal(r2.suggestedRoute, "counsel");
});
