// The restatement rule (restatement.ts) against every saved run.
import { strict as assert } from "node:assert";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { restatesRule, sentences, withoutRestatement } from "./restatement.ts";

const root = new URL("../../", import.meta.url);
const files = ["runs/northwind-msa.results.json", ...readdirSync(new URL("runs/public/", root)).filter((f) => f.endsWith(".json")).map((f) => `runs/public/${f}`)];
const reasons: string[] = files.flatMap((f) => JSON.parse(readFileSync(new URL(f, root), "utf8")).results.map((r: { reason: string }) => r.reason));

test("restatements go, findings and verdicts stay", () => {
  assert.equal(restatesRule("Your playbook allows auto-renewal terms of no more than 12 months."), true);
  assert.equal(restatesRule("Your playbook caps renewal increases at 7%."), true);
  assert.equal(restatesRule("Your playbook wants renewal increases capped at 7%, and nothing here sets any cap."), false);
  assert.equal(restatesRule("Your playbook requires the cap to apply to each party, and no cap is stated for your liability."), false);
  assert.equal(restatesRule("That meets your playbook's Net 30 standard."), false);
  assert.equal(restatesRule("You can't confirm this meets your playbook's limit."), false);
  assert.equal(
    withoutRestatement("The initial term is 24 months and renews automatically for 24 months at a time. Your playbook allows auto-renewal terms of no more than 12 months."),
    "The initial term is 24 months and renews automatically for 24 months at a time.",
  );
  assert.equal(withoutRestatement("Your playbook prefers a 7% cap."), "Your playbook prefers a 7% cap.");
  // Decimals and clause numbers don't end a sentence.
  assert.deepEqual(sentences("Provider commits to 99.9% uptime under §6.1. That meets your playbook's preference."), ["Provider commits to 99.9% uptime under §6.1.", "That meets your playbook's preference."]);
  const kept = "Provider commits to 99.9% monthly availability. That meets your playbook's preference.";
  assert.equal(withoutRestatement(kept), kept);
});

test("on every saved run: nothing is emptied, and each removal is a one-clause playbook sentence", () => {
  assert.ok(reasons.length >= 100, `read ${reasons.length} reasons`);
  let removed = 0;
  for (const reason of reasons) {
    const out = withoutRestatement(reason);
    assert.ok(out.trim().length > 0);
    const gone = sentences(reason).filter((s) => !sentences(out).includes(s));
    for (const s of gone) {
      assert.match(s, /^Your playbook\b/);
      assert.doesNotMatch(s, /,\s*(and|but)\b|;/);
    }
    // What's left never starts with a bare restatement.
    for (const s of sentences(out)) if (sentences(reason).length > 1) assert.equal(restatesRule(s), false, s);
    removed += gone.length;
  }
  assert.ok(removed > 0);
});
