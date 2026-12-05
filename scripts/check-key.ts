// Check an answer key against its contract before any run uses it.
//   node scripts/check-key.ts --key data/public/polytomic-msa-expected.json --contract data/public/polytomic-msa.json
// Fails if a rule is missing or repeated, a clause doesn't exist, or a quote isn't in its clause word for word.
// Prints the state, dependencies and route each rule's entry implies, so the key can be read at a glance.

import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { loadPlaybook } from "../lib/pipeline/load.ts";
import { findQuote } from "../lib/pipeline/quote-check.ts";
import { suggestRoute } from "../lib/pipeline/routing.ts";
import type { ContractDocument } from "../lib/pipeline/types.ts";

const { values } = parseArgs({
  options: {
    key: { type: "string" },
    contract: { type: "string" },
    playbook: { type: "string", default: "data/playbook.json" },
  },
});
if (!values.key || !values.contract) {
  console.error("Usage: node scripts/check-key.ts --key <expected.json> --contract <contract.json>");
  process.exit(2);
}

interface KeyItem { rule: string; status: "flag" | "pass"; clause: string | null; quote: string | null; dependsOn?: string[] }
const key = JSON.parse(await readFile(values.key, "utf8")) as { contract: string; flags: KeyItem[]; passed: KeyItem[] };
const contract = JSON.parse(await readFile(values.contract, "utf8")) as ContractDocument;
const playbook = await loadPlaybook(values.playbook);

const problems: string[] = [];
if (key.contract !== contract.file) problems.push(`The key is for ${key.contract}, the contract is ${contract.file}.`);
const items = [...key.flags, ...key.passed];
for (const r of playbook.rules) {
  const n = items.filter((i) => i.rule === r.id).length;
  if (n !== 1) problems.push(`${r.id} appears ${n} times; every rule needs exactly one entry.`);
}

console.log(`${values.key} against ${contract.file}`);
for (const r of playbook.rules) {
  const k = items.find((i) => i.rule === r.id);
  if (!k) continue;
  const state = k.status === "pass" ? "passed" : k.clause === null ? "not_found" : "flagged";
  if ((k.clause === null) !== (k.quote === null)) problems.push(`${r.id}: clause and quote must both be set or both be null.`);
  let check = "no quote";
  if (k.clause !== null && k.quote !== null) {
    const clause = contract.clauses.find((c) => c.id === k.clause);
    if (!clause) problems.push(`${r.id}: clause ${k.clause} isn't in the contract.`);
    else if (!findQuote(clause.text, k.quote).found) problems.push(`${r.id}: the quote isn't in §${k.clause} word for word.`);
    else check = `quote verified in §${k.clause}`;
  }
  const deps = k.dependsOn ?? [];
  const { route } = suggestRoute({ state, dependsOnMissing: deps, hasStandardFix: Boolean(r.standardFix), quoteFailed: false, conflict: false });
  const label = state === "passed" && deps.length ? `, label "Passed, depends on ${deps.join(" and ")} (not uploaded)"` : "";
  console.log(`  ${r.id.padEnd(4)} ${state.padEnd(9)} route ${(route ?? "none").padEnd(7)} ${check}${deps.length ? `; depends on ${deps.join(", ")}` : ""}${label}`);
}

if (problems.length) {
  console.log(`\n${problems.length} problem(s):`);
  for (const p of problems) console.log(`  ✗ ${p}`);
  process.exit(1);
}
console.log("\nKey OK.");
