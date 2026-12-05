// Run the pipeline from the command line.
//   node scripts/analyze.ts --contract data/northwind-msa.json --playbook data/playbook.json --out runs/northwind-msa.results.json
// --contract can repeat: every file is one document in the contract set.

import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { parseArgs } from "node:util";
import { createClaudeAnalyzer } from "../lib/analyzers/claude.ts";
import { describeMissing } from "../lib/pipeline/missing-documents.ts";
import { loadContractSet, loadPlaybook } from "../lib/pipeline/load.ts";
import { runPipeline } from "../lib/pipeline/run.ts";

const { values } = parseArgs({
  options: {
    contract: { type: "string", multiple: true, default: ["data/northwind-msa.json"] },
    playbook: { type: "string", default: "data/playbook.json" },
    out: { type: "string", default: "runs/northwind-msa.results.json" },
    model: { type: "string", default: "claude-opus-5-5" },
    effort: { type: "string", default: "high" },
  },
});

const contractSet = await loadContractSet(values.contract);
const playbook = await loadPlaybook(values.playbook);
const analyzer = createClaudeAnalyzer({
  model: values.model,
  effort: values.effort as "low" | "medium" | "high" | "xhigh" | "max",
});

console.error(`Checking ${contractSet.documents.map((d) => d.file).join(", ")} against ${playbook.rules.length} rules with ${analyzer.id}…`);
const output = await runPipeline(contractSet, playbook, analyzer, {
  playbookName: values.playbook,
  log: (line) => console.error(`[pipeline] ${line}`),
});

await mkdir(dirname(values.out), { recursive: true });
await writeFile(values.out, JSON.stringify(output, null, 2) + "\n");

console.log(describeMissing(output.missingDocuments));
for (const s of output.documentScopes) {
  console.log(`  ${s.document}: ${s.covers}`);
  for (const x of s.subjects) console.log(`    ${x.subject} (§${x.quote.clauseId} “${x.quote.text}”)`);
  console.log(`    could change: ${s.affects.map((a) => a.ruleId).join(", ") || "no rule"}`);
}
console.log("");
for (const r of output.results) {
  const quote = r.quotes.map((q) => `§${q.clauseId} ${q.check === "verified" ? "✓" : "✗"} “${q.text}”`).join(" | ") || "—";
  const route = r.suggestedRoute === "counsel" ? "→ counsel" : r.suggestedRoute === "handle" ? "→ I'll handle it" : "";
  console.log(`${r.ruleId.padEnd(4)} ${r.label.padEnd(20)} ${String(r.confidence.score).padStart(3)} ${r.confidence.band.padEnd(6)} ${route}`);
  console.log(`     ${quote}`);
  if (r.suggestedRoute === "counsel") console.log(`     why counsel: ${r.routeReasons.join(" ")}`);
}
console.log(`\nWrote ${values.out}`);
