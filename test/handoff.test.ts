import { strict as assert } from "node:assert";
import { test } from "node:test";
import { buildHandoff, handoffText, shortTitle, type HandoffDecision } from "../lib/handoff.ts";
import { playbook, samples } from "../lib/samples.ts";
import type { RuleResult } from "../lib/pipeline/types.ts";

const prepared = new Date("2026-12-15T12:00:00Z");
const build = (id: string, decisions: Record<string, HandoffDecision> = {}, patch?: (r: RuleResult) => RuleResult) => {
  const s = samples.find((x) => x.id === id)!;
  const run = patch ? { ...s.run, results: s.run.results.map(patch) } : s.run;
  return buildHandoff({ run, documents: s.documents, playbook, vendor: s.vendor, decisions, prepared });
};

for (const s of samples) {
  test(`${s.id}: with no decisions, every counsel suggestion is an item, left as suggested, and nothing the model wrote`, () => {
    const h = build(s.id);
    const flags = s.run.results.filter((r) => r.state !== "passed");
    const counsel = flags.filter((r) => r.suggestedRoute === "counsel");
    assert.equal(h.items.length, counsel.length);
    assert.deepEqual(h.tally, { items: counsel.length, flags: flags.length, confirmed: 0, leftAsSuggested: flags.length });
    for (const it of h.items) {
      assert.equal(it.sentBy, "routing");
      assert.ok(it.leftAsSuggested);
      assert.ok(it.reasons.length > 0, `${it.ruleId} has a routing reason`);
    }
    // Every verified primary quote of an item is in the body, word for word.
    for (const r of counsel) for (const q of r.quotes.filter((x) => x.role === "primary" && x.check === "verified")) assert.ok(h.body.includes(`“${q.text}”`), `${r.ruleId}'s quote`);
    // Nothing in the model's own words: no finding, Explain or basis.
    for (const r of s.run.results) {
      for (const prose of [r.reason, r.explain, r.confidence.basis]) if (prose.length > 40) assert.ok(!h.body.includes(prose), `${r.ruleId}'s prose leaked`);
    }
    // Every result lands somewhere: an item, a line, or a count.
    const n = h.items.length + h.handled.length + h.dismissed.length + h.toRequest.length + h.notListed.passed + h.notListed.preferredDismissed + h.notListed.preferredHandled;
    assert.equal(n, s.run.results.length);
    // The memo (Dec 17, /proto/handoff10): a header block with the check's date (the only date), then the issues, and a
    // closing line with the decisions; a brief, not an email: no greeting, sign-off or letter voice, nothing in all caps
    // but the contract's own quoted words and its name's abbreviations, no routing jargon, no leading spaces and never two
    // blank lines in a row, so a paste keeps it.
    assert.match(h.body, /^Contract review: .+\nPlaybook: 10 rules, approved Dec 6\nChecked: .+, by ClauseCheck\nFor counsel: \d+\n\n/);
    assert.match(h.body, /\n\nClauseCheck flagged \d+: .+ Quotes were matched word for word against the contract; documents not provided weren’t checked\.$/);
    assert.ok(!/named above/.test(h.body));
    assert.ok(!/^Hi,|Thanks,|\nDana$/.test(h.body));
    assert.ok(!/\b(I|I’ll|I’ve|I’m|you|your)\b/.test(h.body), "no letter voice");
    assert.ok(!/\b[A-Z]{2,}\b/.test(h.body.replace(/“[^”]*”/g, "").replace(/\b(MSA|CSA|SLA|DPA|SOW|NY|DE)\b/g, "")), "nothing in all caps");
    assert.ok(!/Prepared |WILL HANDLE|DISMISSED\n|Sent by routing|Left as suggested|uploaded document/.test(h.body));
    assert.ok(!h.body.includes(`${s.vendor}, `));
    assert.ok(!/^ +\S/m.test(h.body));
    assert.ok(!h.body.includes("\n\n\n"));
    // Missing documents only on what depends on them: never a list of their own.
    assert.ok(!/^MISSING|^DOCUMENTS/m.test(h.body));
    // Same run, same decisions, same date: same handoff.
    assert.equal(handoffText(build(s.id)), handoffText(h));
  });

  test(`${s.id}: Dana's decisions move rules between items, lines and counts`, () => {
    const flags = s.run.results.filter((r) => r.state !== "passed");
    const handleOne = flags.find((r) => r.suggestedRoute === "handle");
    const reqCounsel = flags.find((r) => r.suggestedRoute === "counsel" && r.tag === "Required");
    const decisions: Record<string, HandoffDecision> = {};
    if (handleOne) decisions[handleOne.ruleId] = { kind: "counsel" };
    if (reqCounsel) decisions[reqCounsel.ruleId] = { kind: "dismiss", reason: "Acceptable for this vendor" };
    const h = build(s.id, decisions);
    if (handleOne) {
      const it = h.items.find((x) => x.ruleId === handleOne.ruleId)!;
      assert.equal(it.sentBy, "reviewer");
      assert.ok(!it.leftAsSuggested);
    }
    if (reqCounsel) {
      const l = h.dismissed.find((x) => x.ruleId === reqCounsel.ruleId)!;
      assert.equal(l.reason, "Acceptable for this vendor");
      assert.ok(l.overrode?.length, "the line says routing had suggested counsel");
      assert.ok(h.body.includes(`- ${l.title}: dismissed in review, reason: Acceptable for this vendor. ClauseCheck had suggested counsel, as`));
    }
    assert.equal(h.tally.confirmed, Object.keys(decisions).length);
  });
}

test("Northwind, as the brief's example: subject, Required lines, Partially Passed, counts", () => {
  const h = build("northwind");
  assert.equal(h.subject, "Contract review: Northwind Cloud MSA, 4 items for counsel");
  // r1 and r6 are Required and suggested as I'll handle it: listed, left as suggested; r2 is Preferred: counted.
  assert.deepEqual(h.handled.map((l) => l.ruleId).sort(), ["r1", "r6"]);
  assert.ok(h.handled.every((l) => l.leftAsSuggested));
  assert.equal(h.notListed.preferredHandled, 1);
  // r10 passed but depends on Exhibit B: a line to request it.
  assert.deepEqual(h.toRequest.map((l) => [l.ruleId, l.documents]), [["r10", ["Exhibit B"]]]);
  // r3 is Not found: no quote, said plainly for one document.
  assert.ok(h.body.includes("For counsel: 4\n"));
  assert.ok(h.body.includes("1. Mutual liability cap (Required)\nNot addressed by the contract."));
  // r6 and r1, left as suggested: said so.
  assert.ok(h.body.includes("Handled without counsel\n- "));
  assert.ok(h.body.includes(": standard fix to be sent (left as suggested)."));
  // r10: the document to request, by its name ("Exhibit B", no "the").
  assert.ok(h.body.includes("To request from the vendor\n- Exhibit B, for Uptime SLA with service credits: the contract meets the rule but relies on it."));
  // The rules not listed and the decisions, as sentences.
  assert.ok(h.body.includes("Not listed: 2 rules met by the contract and 1 Preferred rule handled."));
  assert.ok(h.body.includes("ClauseCheck flagged 7: all 7 left as suggested."));
});

test("a Preferred dismissal is counted, a Required one is listed with its reason", () => {
  const h = build("northwind", { r2: { kind: "dismiss", reason: "AI misread the clause" }, r1: { kind: "dismiss", reason: "Covered elsewhere in the contract" } });
  assert.equal(h.notListed.preferredDismissed, 1);
  assert.deepEqual(h.dismissed.map((l) => [l.ruleId, l.reason]), [["r1", "Covered elsewhere in the contract"]]);
});

test("1Password r5 depends on three documents: all three named on the item", () => {
  const it = build("1password").items.find((x) => x.ruleId === "r5")!;
  assert.deepEqual(it.dependsOn, ["Backup Policy", "Data Processing Agreement", "Privacy Policy"]);
});

test("a failed quote shows the § only, marked, never the model's words", () => {
  const h = build("northwind", {}, (r) => (r.ruleId === "r1" ? { ...r, suggestedRoute: "counsel", quotes: r.quotes.map((q) => ({ ...q, check: "unverified", text: "words the model made up" })) } : r));
  const it = h.items.find((x) => x.ruleId === "r1")!;
  assert.deepEqual(it.reasons, ["Quote not verified"]);
  assert.equal(it.quotes.length, 0);
  assert.match(h.body, /The quote from §\S+ couldn’t be matched to the contract word for word; §\S+ needs reading directly\./);
  assert.ok(!h.body.includes("words the model made up"));
});

test("a conflict shows both quotes and the order-of-precedence clause, deciding nothing", () => {
  const h = build("northwind", {}, (r) =>
    r.ruleId === "r1"
      ? {
          ...r,
          conflict: true,
          suggestedRoute: "counsel",
          quotes: [
            { ...r.quotes[0], role: "primary" },
            { file: r.quotes[0].file, clauseId: "4.1", role: "conflicting", check: "verified", text: "the other side" },
            { file: r.quotes[0].file, clauseId: "15.2", role: "precedence", check: "verified", text: "the MSA governs" },
          ],
        }
      : r,
  );
  const it = h.items.find((x) => x.ruleId === "r1")!;
  assert.ok(it.reasons.includes("Two documents conflict"));
  assert.ok(h.body.includes("\n§4.1: “the other side”\n"));
  assert.ok(h.body.includes("\n§15.2 (order of precedence): “the MSA governs”\n"));
  assert.ok(h.body.includes("Two of the documents provided say different things about it."));
});

test("a rule with no standard fix says so", () => {
  const s = samples[0];
  const pb = { ...playbook, rules: playbook.rules.map((r) => (r.id === "r3" ? { ...r, standardFix: undefined } : r)) };
  const h = buildHandoff({ run: s.run, documents: s.documents, playbook: pb, vendor: s.vendor, decisions: {}, prepared });
  assert.ok(h.body.includes("The playbook has no standard fix."));
  assert.ok(!/Standard fix: “(undefined)?”/.test(h.body));
});

test("nothing for counsel: the subject and body say so", () => {
  const s = samples[0];
  const decisions = Object.fromEntries(s.run.results.filter((r) => r.state !== "passed").map((r) => [r.ruleId, { kind: "handle" as const }]));
  const h = build("northwind", decisions);
  assert.equal(h.subject, "Contract review: Northwind Cloud MSA, nothing for counsel");
  assert.ok(h.body.includes("For counsel: 0\n"));
  assert.ok(!/^1\. /m.test(h.body));
});

test("short titles", () => {
  assert.equal(shortTitle("Master Subscription Agreement (version 2.0.0)"), "MSA");
  assert.equal(shortTitle("Cloud Service Agreement"), "CSA");
});

test("the brief names no one and speaks to no one, whatever the decisions", () => {
  // Adi, Dec 17: a stranger trying the app shouldn't meet a persona's name or a letter's I/you. The playbook's own rule
  // text and the contract's quoted words are left out of the check: they're quoted, not ClauseCheck's.
  const people = /\b(Dana|reviewed by|decided by|dismissed by|sent by|from [A-Z][a-z]+)\b/;
  const voice = /\b(I|I’ll|I’ve|I’m|I’d|me|my|you|your|you’ll|you’ve|she|her|he|his)\b/i;
  for (const s of samples) {
    const flags = s.run.results.filter((r) => r.state !== "passed");
    const sets: Record<string, HandoffDecision>[] = [
      {},
      Object.fromEntries(flags.slice(0, 3).map((r, i) => [r.ruleId, ([{ kind: "handle" }, { kind: "dismiss", reason: "Acceptable for this vendor" }, { kind: "counsel" }] as HandoffDecision[])[i]])),
      Object.fromEntries(flags.map((r) => [r.ruleId, { kind: "counsel" } as HandoffDecision])),
      Object.fromEntries(flags.map((r) => [r.ruleId, { kind: "dismiss", reason: "Covered elsewhere" } as HandoffDecision])),
    ];
    for (const decisions of sets) {
      // An input that still carries a name (as the brief once took one) changes nothing.
      const h = buildHandoff({ run: s.run, documents: s.documents, playbook, vendor: s.vendor, decisions, prepared, ...({ reviewer: "Zed" } as object) });
      const text = handoffText(h)
        .replace(/“[^”]*”/g, "“”")
        .replace(/^Rule: .*$/gm, "Rule:");
      assert.ok(!text.includes("Zed"), `${s.id}: a name passed in`);
      assert.ok(!people.test(text), `${s.id}: names a person: ${text.match(people)?.[0]}`);
      assert.ok(!voice.test(text), `${s.id}: a letter's voice: ${text.match(new RegExp(`.{0,30}${voice.source}.{0,20}`, "i"))?.[0]}`);
    }
  }
});

// Nothing link-shaped (Dec 18): a mail app links a URL, a domain or an email when the copied brief is pasted, and the
// sample's placeholder address went nowhere. Every flag sent to counsel, so every quote is in the brief.
for (const s of samples) {
  test(`${s.id}: the brief has no URL, domain or email`, () => {
    const decisions: Record<string, HandoffDecision> = {};
    for (const r of s.run.results) if (r.state !== "passed") decisions[r.ruleId] = { kind: "counsel" };
    for (const h of [build(s.id), build(s.id, decisions)]) {
      const text = `${h.subject}\n${handoffText(h)}`;
      assert.deepEqual(text.match(/https?:\/\/|www\.|[^\s@]+@[^\s@]+|\b[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}\b/g), null);
    }
  });
}

// No scheme at the start (Dec 18): Safari and Notes paste a plain text that begins with a scheme-shaped word and a
// colon ("Contract:") as one link whose address is the whole brief, percent-encoded. Copy takes the body.
for (const s of samples) {
  test(`${s.id}: the brief doesn't start with a URL scheme`, () => {
    const flags = s.run.results.filter((r) => r.state !== "passed");
    const all = (d: HandoffDecision) => Object.fromEntries(flags.map((r) => [r.ruleId, d]));
    for (const h of [build(s.id), build(s.id, all({ kind: "counsel" })), build(s.id, all({ kind: "handle" })), build(s.id, all({ kind: "dismiss", reason: "Not relevant" }))]) {
      assert.doesNotMatch(h.body, /^[A-Za-z][A-Za-z0-9+.-]*:/);
    }
  });
}
