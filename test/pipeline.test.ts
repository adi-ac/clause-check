import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { findMissingDocuments } from "../lib/pipeline/missing-documents.ts";
import { findQuote } from "../lib/pipeline/quote-check.ts";
import { confidenceBand, suggestRoute } from "../lib/pipeline/routing.ts";
import type { ContractDocument } from "../lib/pipeline/types.ts";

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

const base = { band: "High" as const, dependsOnMissing: [], hasStandardFix: true, quoteFailed: false, conflict: false };

test("routing: a clean high-confidence flag goes to the reviewer", () => {
  assert.equal(suggestRoute({ ...base, state: "flagged" }).route, "handle");
});

test("routing: each counsel condition sends the flag to counsel", () => {
  assert.equal(suggestRoute({ ...base, state: "not_found" }).route, "counsel");
  assert.equal(suggestRoute({ ...base, state: "flagged", band: "Medium" }).route, "counsel");
  assert.equal(suggestRoute({ ...base, state: "flagged", dependsOnMissing: ["Exhibit C"] }).route, "counsel");
  assert.equal(suggestRoute({ ...base, state: "flagged", hasStandardFix: false }).route, "counsel");
  assert.equal(suggestRoute({ ...base, state: "flagged", quoteFailed: true }).route, "counsel");
  assert.equal(suggestRoute({ ...base, state: "flagged", conflict: true }).route, "counsel");
});

test("routing: a passed rule needs no decision unless its quote failed", () => {
  assert.equal(suggestRoute({ ...base, state: "passed", band: "Low" }).route, null);
  assert.equal(suggestRoute({ ...base, state: "passed", quoteFailed: true }).route, "counsel");
});
