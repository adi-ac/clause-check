import { strict as assert } from "node:assert";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadPlaybook } from "../lib/pipeline/load.ts";
import { SCOPE_SYSTEM_PROMPT, SYSTEM_PROMPT } from "../lib/analyzers/prompt.ts";
import { test } from "node:test";
import { documentKind, findMissingDocuments } from "../lib/pipeline/missing-documents.ts";
import { findQuote } from "../lib/pipeline/quote-check.ts";
import { confidenceBand, suggestRoute } from "../lib/pipeline/routing.ts";
import type { Analyzer } from "../lib/analyzers/analyzer.ts";
import { CoverageError, parentIds, runPipeline } from "../lib/pipeline/run.ts";
import type { ContractDocument, MissingDocumentScope, ModelFinding, Playbook, RuleResult } from "../lib/pipeline/types.ts";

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
const FILE = "Northwind_MSA_2026.pdf";

function scope(document: string, clauseId: string, quote: string, subjects: string[]): MissingDocumentScope {
  return {
    document,
    covers: `What §${clauseId} says ${document} holds.`,
    subjects: subjects.map((subject) => ({ subject, file: FILE, clauseId, quote })),
  };
}
const SCOPES = [
  scope("Exhibit B", "6.1", "the service credits described in Exhibit B", ["Service levels"]),
  scope("Exhibit C", "8.1", "safeguards designed to protect Customer Data, as described in Exhibit C", ["Customer Data"]),
  scope("Order Form", "4.1", "the fees set out in each Order Form", ["Fees"]),
];

function finding(ruleId: string, overrides: Partial<ModelFinding> = {}): ModelFinding {
  return {
    ruleId,
    state: "flagged",
    quotes: [{ file: FILE, clauseId: "3.2", quote: "twenty-four (24) month periods", role: "primary" }],
    confidence: 90,
    basis: "Stated plainly.",
    reason: "It breaks the rule.",
    explain: "It matters.",
    conflict: false,
    ...overrides,
  };
}

type Stub = Analyzer & { asked: string[][]; scopeCalls: number };

/** Answers each call from queues, recording which rules each findings call was asked for. */
function stubAnalyzer(
  responses: ((ruleIds: string[]) => ModelFinding[])[],
  scopeResponses: MissingDocumentScope[][] = [SCOPES],
): Stub {
  const stub: Stub = {
    id: "stub",
    asked: [],
    scopeCalls: 0,
    async scopeMissingDocuments() {
      return { scopes: scopeResponses[stub.scopeCalls++], servedBy: "stub" };
    },
    async analyze(req) {
      const ids = req.rules.map((r) => r.id);
      stub.asked.push(ids);
      return { findings: responses[stub.asked.length - 1](ids), servedBy: "stub" };
    },
  };
  return stub;
}

const allFlagged = (ids: string[]) => ids.map((id) => finding(id));
const result = (out: { results: RuleResult[] }, id: string) => out.results.find((r) => r.ruleId === id)!;

test("pipeline: one scope per document is applied to every rule it names, whatever the confidence", async () => {
  const out = await runPipeline({ documents: [northwind] }, playbook, stubAnalyzer([
    (ids) => ids.map((id) => finding(id, { confidence: id === "r7" ? 97 : 40 })),
  ]));
  for (const id of ["r5", "r7"]) {
    assert.deepEqual(result(out, id).dependsOnMissing, ["Exhibit C"]);
    assert.equal(result(out, id).suggestedRoute, "counsel");
  }
  const r1 = result(out, "r1");
  assert.equal(r1.confidence.band, "Low");
  assert.equal(r1.suggestedRoute, "handle");
  assert.deepEqual(r1.missingDocumentChecks.map((c) => c.couldChange), [false, false, false]);
  assert.equal(out.documentScopes[1].subjects[0].quote.check, "verified");
});

test("pipeline: a passed rule that depends on a missing document says so and doesn't go to counsel", async () => {
  const out = await runPipeline({ documents: [northwind] }, playbook, stubAnalyzer([
    (ids) => ids.map((id) =>
      ["r8", "r9", "r10"].includes(id)
        ? finding(id, { state: "passed", quotes: [{ file: FILE, clauseId: "6.1", quote: "99.9% of the time", role: "primary" }] })
        : finding(id),
    ),
  ]));
  const r10 = result(out, "r10");
  assert.equal(r10.label, "Passed, depends on Exhibit B (not uploaded)");
  assert.equal(r10.suggestedRoute, null);
  assert.equal(r10.standardFix, null);
  assert.equal(result(out, "r9").label, "Passed");
});

test("pipeline: scopes that skip a document, misquote, cite a clause that doesn't name it or invent a subject are asked for again", async () => {
  const withSign = [scope("Exhibit B", "§6.1", "the service credits described in Exhibit B", ["Service levels"]), SCOPES[1], SCOPES[2]];
  const signed = await runPipeline({ documents: [northwind] }, playbook, stubAnalyzer([allFlagged], [withSign]));
  assert.equal(signed.documentScopes[0].subjects[0].quote.clauseId, "6.1");

  const misquoted = [SCOPES[0], scope("Exhibit C", "8.1", "safeguards to protect Customer Data", ["Customer Data"]), SCOPES[2]];
  const offClause = [SCOPES[0], scope("Exhibit C", "8.3", "available for export for thirty (30) days", ["Customer Data"]), SCOPES[2]];
  const invented = [SCOPES[0], scope("Exhibit C", "8.1", "protect Customer Data", ["Security"]), SCOPES[2]];
  for (const bad of [SCOPES.slice(0, 2), misquoted, offClause, invented]) {
    const stub = stubAnalyzer([allFlagged], [bad, SCOPES]);
    const out = await runPipeline({ documents: [northwind] }, playbook, stub);
    assert.equal(stub.scopeCalls, 2);
    assert.deepEqual(result(out, "r7").dependsOnMissing, ["Exhibit C"]);
  }
  await assert.rejects(
    runPipeline({ documents: [northwind] }, playbook, stubAnalyzer([allFlagged], [misquoted, misquoted])),
    CoverageError,
  );
});

test("pipeline: a subject touches every rule that has it, and only those", async () => {
  const out = await runPipeline({ documents: [northwind] }, playbook, stubAnalyzer([allFlagged]));
  const dependents = (doc: string) => out.results.filter((r) => r.dependsOnMissing.includes(doc)).map((r) => r.ruleId);
  assert.deepEqual(dependents("Exhibit C"), ["r5", "r7"]);
  assert.deepEqual(dependents("Order Form"), ["r4"]);
  assert.deepEqual(dependents("Exhibit B"), ["r10"]);
  assert.match(result(out, "r5").missingDocumentChecks[1].reason, /Customer Data: §8\.1/);
});

test("playbook: every rule needs a subject", async () => {
  const dir = mkdtempSync(join(tmpdir(), "playbook-"));
  const path = join(dir, "playbook.json");
  writeFileSync(path, JSON.stringify({ name: "x", rules: [{ id: "r1", title: "t", text: "x", tag: "Required", subjects: [] }] }));
  await assert.rejects(loadPlaybook(path), /needs at least one subject/);
});

test("pipeline: with nothing missing, the scope step is skipped", async () => {
  const selfContained: ContractDocument = { ...northwind, clauses: northwind.clauses.filter((c) => !["4.1", "6.1", "8.1"].includes(c.id)) };
  const stub = stubAnalyzer([allFlagged], []);
  const out = await runPipeline({ documents: [selfContained] }, playbook, stub);
  assert.equal(stub.scopeCalls, 0);
  assert.equal(result(out, "r5").suggestedRoute, "handle");
});

test("pipeline: a rule still without a valid finding after the retry fails the run", async () => {
  const stub = stubAnalyzer([(ids) => ids.filter((id) => id !== "r9").map((id) => finding(id)), () => []]);
  await assert.rejects(runPipeline({ documents: [northwind] }, playbook, stub), CoverageError);
  assert.deepEqual(stub.asked[1], ["r9"]);
});

test("pipeline: a quote that isn't word for word becomes Needs your judgment and goes to counsel", async () => {
  const out = await runPipeline({ documents: [northwind] }, playbook, stubAnalyzer([
    (ids) => ids.map((id) =>
      id === "r2"
        ? finding(id, { quotes: [{ file: FILE, clauseId: "3.2", quote: "at least 90 days before", role: "primary" }] })
        : finding(id),
    ),
  ]));
  const r2 = result(out, "r2");
  assert.equal(r2.label, "Needs your judgment");
  assert.equal(r2.quotes[0].check, "unverified");
  assert.equal(r2.suggestedRoute, "counsel");
});

// ---- The public agreements: missing documents and scopes ----

const publicContract = (name: string) => JSON.parse(readFileSync(`data/public/${name}.json`, "utf8")) as ContractDocument;
const one = (file: string, clauses: [string, string, string][]): ContractDocument => ({
  file,
  title: "Master Agreement",
  clauses: clauses.map(([id, heading, text]) => ({ id, heading, text })),
});

test("missing documents: named documents and their abbreviations count, under the contract's own name", () => {
  const missing = findMissingDocuments({ documents: [publicContract("schematic-csa")] });
  assert.deepEqual(missing.map((m) => m.name), ["Cover Page", "DPA", "Order Form", "Security Policy", "SLA"]);
  assert.deepEqual(missing.find((m) => m.name === "SLA")!.mentionedIn.map((x) => x.clauseId), ["1.2", "13.2"]);

  const onePassword = findMissingDocuments({ documents: [publicContract("1password-saas-manager-msa")] });
  assert.ok(onePassword.some((m) => m.name === "Service Level Agreement"));
  assert.ok(onePassword.some((m) => m.name === "Data Processing Agreement"));
});

test("missing documents: two spellings of one document are one entry, named as the contract mostly writes it", () => {
  const msa = one("MSA.pdf", [
    ["1", "Data", "Vendor will sign a Data Processing Addendum (the “DPA”)."],
    ["2", "Data", "The DPA controls. Deletion follows the DPA."],
    ["3", "Uptime", "Credits are set out in the SLAs."],
  ]);
  const missing = findMissingDocuments({ documents: [msa] });
  assert.deepEqual(missing.map((m) => m.name), ["DPA", "SLA"]);
  assert.deepEqual(missing[0].mentionedIn.map((x) => x.clauseId), ["1", "2"]);

  const dpa: ContractDocument = { file: "Acme_Data_Processing_Addendum.pdf", title: "Data Processing Addendum", clauses: [] };
  assert.deepEqual(findMissingDocuments({ documents: [msa, dpa] }).map((m) => m.name), ["SLA"]);
});

test("missing documents: policies are named by their capitalised name, without the word before it", () => {
  const msa = one("MSA.pdf", [
    ["1", "Security", "Vendor will follow its Security Policy and The Acceptable Use Policy."],
    ["2", "General", "The Policy and any policy of the Customer are unaffected."],
  ]);
  assert.deepEqual(findMissingDocuments({ documents: [msa] }).map((m) => m.name), ["Acceptable Use Policy", "Security Policy"]);
});

test("missing documents: a schedule whose text is in the upload isn't missing, and lists name each one", () => {
  const onePassword = findMissingDocuments({ documents: [publicContract("1password-saas-manager-msa")] });
  assert.ok(!onePassword.some((m) => m.name.startsWith("Schedule")), onePassword.map((m) => m.name).join(", "));

  const msa = one("MSA.pdf", [
    ["1", "Scope", "Schedules 1, 2 and 12 apply, and Exhibits B and C."],
    ["S12-1", "Schedule 12: Support", "Support hours."],
    ["S1-1", "Schedule 1 – Definitions", "Words."],
  ]);
  assert.deepEqual(findMissingDocuments({ documents: [msa] }).map((m) => m.name), ["Exhibit B", "Exhibit C", "Schedule 2"]);
});

test("scopes: a subject given twice passes if one of its quotes does", async () => {
  const twice: MissingDocumentScope = {
    ...SCOPES[1],
    subjects: [
      { subject: "Customer Data", file: FILE, clauseId: "8.1", quote: "words that aren't there" },
      { subject: "Customer Data", file: FILE, clauseId: "8.1", quote: "safeguards designed to protect Customer Data, as described in Exhibit C" },
    ],
  };
  const stub = stubAnalyzer([allFlagged], [[SCOPES[0], twice, SCOPES[2]]]);
  const out = await runPipeline({ documents: [northwind] }, playbook, stub);
  assert.equal(stub.scopeCalls, 1);
  assert.equal(out.documentScopes[1].subjects.length, 1);
  assert.deepEqual(result(out, "r7").dependsOnMissing, ["Exhibit C"]);

  const bothBad = { ...twice, subjects: [twice.subjects[0], { ...twice.subjects[0], quote: "nor these" }] };
  const retried = stubAnalyzer([allFlagged], [[SCOPES[0], bothBad, SCOPES[2]], SCOPES]);
  await runPipeline({ documents: [northwind] }, playbook, retried);
  assert.equal(retried.scopeCalls, 2);
});

test("subjects: an Order Form that sets the renewal term doesn't touch the notice rule", async () => {
  const polytomic = publicContract("polytomic-msa");
  const term = "this Agreement is for the Initial Service Term as specified in the Order Form";
  const orderForm: MissingDocumentScope = {
    document: "Order Form",
    covers: "The Initial Service Term.",
    subjects: [{ subject: "Renewal term", file: polytomic.file, clauseId: "5.1", quote: term }],
  };
  const stub: Analyzer = {
    id: "stub",
    async scopeMissingDocuments() {
      return { scopes: [orderForm], servedBy: "stub" };
    },
    async analyze(req) {
      return { findings: req.rules.map((r) => finding(r.id, { state: "not_found", quotes: [] })), servedBy: "stub" };
    },
  };
  const out = await runPipeline({ documents: [polytomic] }, playbook, stub);
  assert.deepEqual(out.results.filter((r) => r.dependsOnMissing.length).map((r) => r.ruleId), ["r1"]);
  assert.notDeepEqual(playbook.rules.find((r) => r.id === "r1")!.subjects, playbook.rules.find((r) => r.id === "r2")!.subjects);
});

test("prompts: the scope and hand-over rules are there, and no prompt names a contract's documents or parties", () => {
  assert.match(SCOPE_SYSTEM_PROMPT, /doesn't cover a subject that a clause in the uploaded documents already settles/);
  // A clause that hands the rule's terms to a missing document is flagged; a rule no clause mentions stays not found.
  assert.match(SYSTEM_PROMPT, /explicitly leaves the very thing the rule puts a limit on to a document that wasn't uploaded/);
  assert.match(SYSTEM_PROMPT, /Mark it flagged/);
  assert.match(SYSTEM_PROMPT, /A rule that no clause mentions at all stays not_found\./);
  // Handing over a related thing doesn't count, and a clause that meets the rule itself stays passed.
  assert.match(SYSTEM_PROMPT, /very thing the rule puts a limit on/);
  assert.match(SYSTEM_PROMPT, /A clause that leaves a different thing to the document doesn't count/);
  // Passed only when the clause itself states what the rule requires; if that is left to a missing document, flagged.
  assert.match(SYSTEM_PROMPT, /meets the rule in its own words only when it states what the rule requires/);
  assert.match(SYSTEM_PROMPT, /stays passed when it leaves only other details/);
  assert.match(SYSTEM_PROMPT, /When the clause leaves what the rule requires to that document, the rule is flagged, naming the document, not passed\./);
  const contracts = [northwind, ...["polytomic-msa", "schematic-csa", "1password-saas-manager-msa", "greenhouse-msa", "traceable-msa"].map(publicContract)];
  const names = new Set<string>();
  for (const c of contracts) {
    for (const m of findMissingDocuments({ documents: [c] })) names.add(m.name);
    // "Trelica Limited, a 1Password company (“Trelica”), and …" -> Trelica, 1Password
    for (const party of (c.parties ?? "").split(/\band\b/)) {
      const first = party.trim().split(/[\s,]/)[0];
      // A name is capitalised ("Harness"); "the entity …" and "its subsidiaries" name no one.
      if (first && /^[A-Z0-9]/.test(first)) names.add(first);
    }
    names.add(c.file.split("_")[0]);
  }
  for (const prompt of [SCOPE_SYSTEM_PROMPT, SYSTEM_PROMPT]) {
    for (const name of names) assert.ok(!prompt.includes(name), `a prompt names "${name}" from a contract in data/`);
    // Section numbers only as format examples ("8.1", "3.2", §4.3), never with a document's words.
    assert.doesNotMatch(prompt, /§\s?\d+(?:\.\d+)*\s+(?:of|in)\s+[A-Z]/);
  }
});

test("clause ids: a sub-paragraph id climbs to its parent clauses, nearest first", () => {
  assert.deepEqual(parentIds("12.3.3"), ["12.3", "12"]);
  assert.deepEqual(parentIds("8.2(a)(ii)"), ["8.2(a)", "8.2", "8"]);
  assert.deepEqual(parentIds("S1-1.1.2"), ["S1-1.1", "S1-1"]);
  assert.deepEqual(parentIds("7"), []);
});

test("quotes: a quote cited to a sub-paragraph is checked word for word in its parent clause", async () => {
  const onePassword = publicContract("1password-saas-manager-msa");
  const F = onePassword.file;
  const cap = "shall be limited to the Subscription Fees paid or payable for the Services performed in such Year";
  const stub = (quote: string, clauseId: string): Analyzer => ({
    id: "stub",
    async scopeMissingDocuments(req) {
      return { scopes: req.missingDocuments.map((m) => ({ document: m.name, covers: "Nothing the rules need.", subjects: [] })), servedBy: "stub" };
    },
    async analyze(req) {
      return {
        findings: req.rules.map((r) =>
          finding(r.id, r.id === "r3" ? { state: "passed", quotes: [{ file: F, clauseId, quote, role: "primary" }] } : { state: "not_found", quotes: [] }),
        ),
        servedBy: "stub",
      };
    },
  });

  const r3 = result(await runPipeline({ documents: [onePassword] }, playbook, stub(cap, "12.3.3")), "r3");
  assert.equal(r3.quotes[0].check, "verified");
  assert.equal(r3.quotes[0].clauseId, "12.3");
  assert.equal(r3.label, "Passed");

  // The parent clause is checked exactly as any clause: a changed word still fails.
  const changed = result(await runPipeline({ documents: [onePassword] }, playbook, stub(cap.replace("such Year", "any Year"), "12.3.3")), "r3");
  assert.equal(changed.quotes[0].check, "unverified");
  assert.equal(changed.label, "Needs your judgment");

  // Words from another clause don't move there: only the nearest parent that exists is tried.
  const elsewhere = result(await runPipeline({ documents: [onePassword] }, playbook, stub("Trelica may modify the MSA from time to time", "12.3.3")), "r3");
  assert.equal(elsewhere.quotes[0].check, "unverified");
  assert.match(elsewhere.quotes[0].failure ?? "", /§12\.3\.3 isn't in/);
});

// ---- Dec 19: Greenhouse and Traceable ----

test("missing documents: an ordering document called an Order is the Order Form entry, named as the contract writes it", () => {
  const msa = one("MSA.pdf", [
    ["1", "Fees", "Customer will pay the fees in each Order. Purchase Order numbers are for reference only."],
    ["2", "Term", "Any applicable Orders renew as stated in the Order, in order to keep the Order of precedence."],
  ]);
  const missing = findMissingDocuments({ documents: [msa] });
  assert.deepEqual(missing.map((m) => m.name), ["Order"]);
  assert.deepEqual(missing[0].mentionedIn.map((x) => x.clauseId), ["1", "2"]);

  // A contract that also writes "Order Form" keeps that name, however often it says "Order".
  const both = one("MSA.pdf", [
    ["1", "Fees", "Fees are in each Order. Each Order and the Order lists them."],
    ["2", "Term", "The Order Form sets the term."],
  ]);
  assert.deepEqual(findMissingDocuments({ documents: [both] }).map((m) => m.name), ["Order Form"]);

  const traceable = findMissingDocuments({ documents: [publicContract("traceable-msa")] }).map((m) => m.name);
  assert.ok(traceable.includes("Order"), traceable.join(", "));
});

test("missing documents: terms the contract points at by address count, and so does their capitalised name", () => {
  const msa = one("MSA.pdf", [
    ["1", "Support", "Vendor will provide support pursuant to its support terms available at https://example.com/support."],
    ["2", "Changes", "Vendor may modify the Support Terms with notice. These terms available at www.example.com apply."],
    ["3", "General", "The terms and conditions of this Agreement govern."],
  ]);
  const missing = findMissingDocuments({ documents: [msa] });
  assert.deepEqual(missing.map((m) => m.name), ["Support Terms"]);
  assert.deepEqual(missing[0].mentionedIn.map((x) => x.clauseId), ["1", "2"]);

  const traceable = findMissingDocuments({ documents: [publicContract("traceable-msa")] }).map((m) => m.name);
  assert.deepEqual(traceable, ["DPA", "Order", "Support Terms"]);
  const greenhouse = findMissingDocuments({ documents: [publicContract("greenhouse-msa")] }).map((m) => m.name);
  for (const name of ["Data Processing Addendum", "Order Form", "SLA"]) assert.ok(greenhouse.includes(name), greenhouse.join(", "));
});

test("document kinds: two spellings of one document are one kind", () => {
  assert.equal(documentKind("DPA"), documentKind("Data Processing Addendum"));
  assert.equal(documentKind("Data Processing Agreement"), "Data Processing Agreement");
  assert.equal(documentKind("Order"), "Order Form");
  assert.equal(documentKind("SLA"), "Service Level Agreement");
  assert.equal(documentKind("Support Terms"), "Support Terms");
});
