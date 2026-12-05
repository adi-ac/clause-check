import type { Analyzer } from "../analyzers/analyzer.ts";
import { findMissingDocuments } from "./missing-documents.ts";
import { findQuote } from "./quote-check.ts";
import { confidenceBand, suggestRoute } from "./routing.ts";
import type {
  CheckedQuote,
  ContractSet,
  ModelFinding,
  ModelQuote,
  PipelineOutput,
  Playbook,
  PlaybookRule,
  RuleResult,
} from "./types.ts";

/** A rule ended without a state. BRIEF.md calls this a blocker. */
export class CoverageError extends Error {}

export interface RunOptions {
  playbookName?: string;
  /** Extra model calls for rules that came back missing or invalid. */
  retries?: number;
  log?: (line: string) => void;
}

/**
 * The pipeline: contract set and playbook in, one checked result per rule out.
 * The analyzer is the only part that talks to a model.
 */
export async function runPipeline(
  contractSet: ContractSet,
  playbook: Playbook,
  analyzer: Analyzer,
  options: RunOptions = {},
): Promise<PipelineOutput> {
  const log = options.log ?? (() => {});
  const retries = options.retries ?? 1;
  const missingDocuments = findMissingDocuments(contractSet);
  const missingNames = missingDocuments.map((m) => m.name);

  const accepted = new Map<string, ModelFinding>();
  const servedBy = new Set<string>();
  let pending: PlaybookRule[] = playbook.rules;

  for (let attempt = 0; attempt <= retries && pending.length > 0; attempt++) {
    if (attempt > 0) log(`Retrying ${pending.length} rule(s): ${pending.map((r) => r.id).join(", ")}`);
    const out = await analyzer.analyze({ contractSet, rules: pending, missingDocuments });
    servedBy.add(out.servedBy);

    const wanted = new Set(pending.map((r) => r.id));
    const seen = new Set<string>();
    for (const f of out.findings) {
      if (!wanted.has(f.ruleId)) {
        log(`Ignored a finding for ${f.ruleId}: not one of the rules asked for.`);
        continue;
      }
      if (seen.has(f.ruleId)) {
        log(`${f.ruleId} came back twice; asking again.`);
        accepted.delete(f.ruleId);
        continue;
      }
      seen.add(f.ruleId);
      const problem = invalidFinding(f, missingNames);
      if (problem) {
        log(`${f.ruleId}: ${problem}; asking again.`);
        continue;
      }
      accepted.set(f.ruleId, f);
    }
    // Duplicates were deleted above; anything not accepted goes round again.
    pending = pending.filter((r) => !accepted.has(r.id));
  }

  if (pending.length > 0) {
    throw new CoverageError(`No valid state for ${pending.map((r) => r.id).join(", ")} after ${retries + 1} attempt(s).`);
  }

  const results = playbook.rules.map((rule) => buildResult(rule, accepted.get(rule.id)!, contractSet, missingNames, log));

  return {
    ranAt: new Date().toISOString(),
    analyzer: analyzer.id,
    servedBy: [...servedBy],
    playbook: options.playbookName ?? playbook.name,
    documents: contractSet.documents.map((d) => d.file),
    missingDocuments,
    results,
  };
}

/** A finding the pipeline can't use at all. Quote problems are not here: those are shown as unverified. */
export function invalidFinding(f: ModelFinding, missingNames: string[]): string | null {
  if (!f.basis.trim()) return "no basis for the confidence";
  if (!f.reason.trim()) return "no reason";
  if (!Number.isInteger(f.confidence) || f.confidence < 0 || f.confidence > 100) {
    return `confidence ${f.confidence} is outside 0–100`;
  }
  // Every missing document checked exactly once, nothing else, each with a reason.
  const checked = f.missingDocumentChecks.map((c) => c.document);
  const unknown = checked.filter((d) => !missingNames.includes(d));
  if (unknown.length) return `checked documents that aren't missing: ${unknown.join(", ")}`;
  const unchecked = missingNames.filter((d) => !checked.includes(d));
  if (unchecked.length) return `didn't check ${unchecked.join(", ")}`;
  if (new Set(checked).size !== checked.length) return "checked a missing document twice";
  if (f.missingDocumentChecks.some((c) => !c.reason.trim())) return "a missing-document check has no reason";
  return null;
}

function checkQuote(q: ModelQuote, set: ContractSet): CheckedQuote {
  const base = { file: q.file, clauseId: q.clauseId, role: q.role };
  const fail = (failure: string): CheckedQuote => ({ ...base, check: "unverified", text: q.quote, failure });

  const doc = set.documents.find((d) => d.file === q.file);
  if (!doc) return fail(`${q.file} isn't in the contract set.`);
  const clause = doc.clauses.find((c) => c.id === q.clauseId);
  if (!clause) return fail(`§${q.clauseId} isn't in ${q.file}.`);

  const match = findQuote(clause.text, q.quote);
  if (match.found) return { ...base, check: "verified", text: match.original };

  // Not in the cited clause. Say where it is, if anywhere, but don't move it.
  const elsewhere = set.documents.flatMap((d) =>
    d.clauses.filter((c) => findQuote(c.text, q.quote).found).map((c) => `§${c.id} of ${d.file}`),
  );
  return fail(
    elsewhere.length
      ? `Not in §${q.clauseId}; the words appear in ${elsewhere.join(", ")}.`
      : `Not found word for word anywhere in the contract set.`,
  );
}

function buildResult(
  rule: PlaybookRule,
  f: ModelFinding,
  set: ContractSet,
  missingNames: string[],
  log: (line: string) => void,
): RuleResult {
  let quotes = f.quotes.map((q) => checkQuote(q, set));
  const notes: string[] = [];

  if (f.state === "not_found" && quotes.length > 0) {
    log(`${rule.id}: not found, but the model gave ${quotes.length} quote(s); dropped them.`);
    quotes = [];
  }
  const noQuote = f.state !== "not_found" && quotes.length === 0;
  if (noQuote) notes.push("The model gave no quote for this state.");
  const quoteFailed = noQuote || quotes.some((q) => q.check === "unverified");

  // Listed in the missing-documents order, so results are stable across runs.
  const missingDocumentChecks = missingNames.map((name) => {
    const c = f.missingDocumentChecks.find((x) => x.document === name)!;
    return { document: name, couldChange: c.couldChange, reason: c.reason.trim() };
  });
  const dependsOnMissing = missingDocumentChecks.filter((c) => c.couldChange).map((c) => c.document);

  const band = confidenceBand(f.confidence);
  const hasStandardFix = Boolean(rule.standardFix?.trim());
  const conflict = f.conflict && quotes.length >= 2;
  const routing = suggestRoute({ state: f.state, dependsOnMissing, hasStandardFix, quoteFailed, conflict });

  const label: RuleResult["label"] = quoteFailed
    ? "Needs your judgment"
    : f.state === "flagged" ? "Flagged" : f.state === "passed" ? "Passed" : "Not found";

  return {
    ruleId: rule.id,
    ruleTitle: rule.title,
    tag: rule.tag,
    state: f.state,
    label,
    quotes,
    confidence: { score: f.confidence, band, basis: [f.basis.trim(), ...notes].join(" ") },
    reason: f.reason.trim(),
    explain: f.explain.trim(),
    missingDocumentChecks,
    dependsOnMissing,
    conflict,
    standardFix: f.state === "passed" ? null : (rule.standardFix ?? null),
    suggestedRoute: routing.route,
    routeReasons: routing.reasons,
  };
}
