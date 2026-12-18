import type { Analyzer } from "../analyzers/analyzer.ts";
import { findMissingDocuments } from "./missing-documents.ts";
import { findQuote } from "./quote-check.ts";
import { confidenceBand, suggestRoute } from "./routing.ts";
import type {
  CheckedDocumentScope,
  CheckedQuote,
  ContractSet,
  MissingDocument,
  MissingDocumentScope,
  ModelFinding,
  ModelQuote,
  PipelineOutput,
  Playbook,
  PlaybookRule,
  RuleResult,
} from "./types.ts";

/** A rule ended without a state, or a missing document without a scope. BRIEF.md calls this a blocker. */
export class CoverageError extends Error {}

export interface RunOptions {
  playbookName?: string;
  /** Extra model calls for answers that came back missing or invalid. */
  retries?: number;
  /** No retry starts after this time (epoch ms), so a call inside a time-limited function can't run past it (/run). */
  retryUntil?: number;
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
  const scope = await runScope(contractSet, playbook, analyzer, options);
  return runFindings(contractSet, playbook, analyzer, scope, options);
}

/** Step 1's result: the documents the set names but doesn't hold, their checked scopes, and who answered. */
export interface ScopeStep {
  missingDocuments: MissingDocument[];
  documentScopes: CheckedDocumentScope[];
  servedBy: string[];
}

/**
 * Step 1 on its own (Dec 18, for the app's short calls, /run): the missing documents (code) and, if there are any,
 * one scope each (one model call). runPipeline is this and then runFindings.
 */
export async function runScope(contractSet: ContractSet, playbook: Playbook, analyzer: Analyzer, options: RunOptions = {}): Promise<ScopeStep> {
  const log = options.log ?? (() => {});
  const retries = options.retries ?? 1;
  const missingDocuments = findMissingDocuments(contractSet);
  const servedBy = new Set<string>();

  // Step 1: one scope per missing document, decided once for the whole run.
  let documentScopes: CheckedDocumentScope[] = [];
  if (missingDocuments.length > 0) {
    for (let attempt = 0; attempt <= retries; attempt++) {
      if (attempt > 0 && options.retryUntil && Date.now() > options.retryUntil) break;
      if (attempt > 0) log("Asking for the document scopes again.");
      const out = await analyzer.scopeMissingDocuments({ contractSet, rules: playbook.rules, missingDocuments });
      servedBy.add(out.servedBy);
      const checked = checkScopes(out.scopes, missingDocuments, playbook.rules, contractSet);
      if (typeof checked === "string") {
        log(`Document scopes: ${checked}.`);
        continue;
      }
      documentScopes = checked;
      break;
    }
    if (documentScopes.length === 0) {
      throw new CoverageError(`No valid scope for the missing documents after ${retries + 1} attempt(s).`);
    }
  }

  return { missingDocuments, documentScopes, servedBy: [...servedBy] };
}

/** Step 2 on its own: one finding per rule with step 1's scopes as settled, then the quote check, confidence and
 *  routing in code. */
export async function runFindings(
  contractSet: ContractSet,
  playbook: Playbook,
  analyzer: Analyzer,
  scope: ScopeStep,
  options: RunOptions = {},
): Promise<PipelineOutput> {
  const log = options.log ?? (() => {});
  const retries = options.retries ?? 1;
  const { missingDocuments, documentScopes } = scope;
  const servedBy = new Set<string>(scope.servedBy);

  // Step 2: one finding per rule, with the scopes as settled facts.
  const accepted = new Map<string, ModelFinding>();
  let pending: PlaybookRule[] = playbook.rules;
  for (let attempt = 0; attempt <= retries && pending.length > 0; attempt++) {
    if (attempt > 0 && options.retryUntil && Date.now() > options.retryUntil) break;
    if (attempt > 0) log(`Retrying ${pending.length} rule(s): ${pending.map((r) => r.id).join(", ")}`);
    const out = await analyzer.analyze({ contractSet, rules: pending, missingDocuments, documentScopes });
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
      const problem = invalidFinding(f);
      if (problem) {
        log(`${f.ruleId}: ${problem}; asking again.`);
        continue;
      }
      accepted.set(f.ruleId, f);
    }
    pending = pending.filter((r) => !accepted.has(r.id));
  }
  if (pending.length > 0) {
    throw new CoverageError(`No valid state for ${pending.map((r) => r.id).join(", ")} after ${retries + 1} attempt(s).`);
  }

  const results = playbook.rules.map((rule) =>
    buildResult(rule, accepted.get(rule.id)!, contractSet, documentScopes, log),
  );

  return {
    ranAt: new Date().toISOString(),
    analyzer: analyzer.id,
    servedBy: [...servedBy],
    playbook: options.playbookName ?? playbook.name,
    documents: contractSet.documents.map((d) => d.file),
    missingDocuments,
    documentScopes,
    results,
  };
}

/**
 * Check the scopes: exactly one per missing document; each subject on the
 * playbook's list, once, resting on a quote that passes the word-for-word check
 * in a clause that names the document. Then match subjects to rules in code.
 * Returns the problem as a string, or the checked scopes in missing-documents order.
 */
export function checkScopes(
  scopes: MissingDocumentScope[],
  missing: MissingDocument[],
  rules: PlaybookRule[],
  set: ContractSet,
): CheckedDocumentScope[] | string {
  const names = missing.map((m) => m.name);
  const given = scopes.map((s) => s.document);
  const unknown = given.filter((d) => !names.includes(d));
  if (unknown.length) return `scoped documents that aren't missing: ${unknown.join(", ")}`;
  const unscoped = names.filter((d) => !given.includes(d));
  if (unscoped.length) return `no scope for ${unscoped.join(", ")}`;
  if (new Set(given).size !== given.length) return "a document was scoped twice";

  const playbookSubjects = new Set(rules.flatMap((r) => r.subjects));
  const checked: CheckedDocumentScope[] = [];
  for (const m of missing) {
    const s = scopes.find((x) => x.document === m.name)!;
    if (!s.covers.trim()) return `${m.name}: no description of what it covers`;
    const named = s.subjects.map((x) => x.subject);
    const stray = named.find((x) => !playbookSubjects.has(x));
    if (stray) return `${m.name}: "${stray}" isn't a playbook subject`;

    // A subject can come back more than once, each time with a different clause that says so.
    // One that passes is enough; the subject fails only when none of its quotes pass.
    const subjects: CheckedDocumentScope["subjects"] = [];
    for (const subject of [...new Set(named)]) {
      const problems: string[] = [];
      for (const x of s.subjects.filter((y) => y.subject === subject)) {
        const quote = checkQuote({ file: x.file, clauseId: x.clauseId, quote: x.quote, role: "primary" }, set);
        if (quote.check === "unverified") problems.push(`quote for ${subject} failed the check (${quote.failure})`);
        else if (!m.mentionedIn.some((c) => c.file === quote.file && c.clauseId === quote.clauseId)) {
          problems.push(`${subject} rests on §${quote.clauseId}, which doesn't name it`);
        } else {
          subjects.push({ subject, quote });
          break;
        }
      }
      if (!subjects.some((x) => x.subject === subject)) return `${m.name}: ${problems[0]}`;
    }

    // Code, not the model, decides which rules a subject touches.
    const affects = rules.flatMap((r) => {
      const hit = subjects.find((x) => r.subjects.includes(x.subject));
      return hit ? [{ ruleId: r.id, reason: `${m.name} could cover ${hit.subject}: §${hit.quote.clauseId} “${hit.quote.text}”.` }] : [];
    });
    checked.push({ document: m.name, covers: s.covers.trim(), subjects, affects });
  }
  return checked;
}

/** A finding the pipeline can't use at all. Quote problems are not here: those are shown as unverified. */
export function invalidFinding(f: ModelFinding): string | null {
  if (!f.basis.trim()) return "no basis for the confidence";
  if (!f.reason.trim()) return "no reason";
  if (!Number.isInteger(f.confidence) || f.confidence < 0 || f.confidence > 100) {
    return `confidence ${f.confidence} is outside 0–100`;
  }
  return null;
}

/** "§ 8.1" -> "8.1". A clause reference, not quoted text, so this doesn't loosen the quote check. */
function clauseRef(id: string): string {
  return id.trim().replace(/^(?:§+|section)\s*/i, "");
}

/** "12.3.3" -> ["12.3", "12"]; "8.2(a)(ii)" -> ["8.2(a)", "8.2", "8"]; "S1-1.1.2" -> ["S1-1.1", "S1-1"]. Nearest first. */
export function parentIds(id: string): string[] {
  const parents: string[] = [];
  let rest = id;
  for (;;) {
    const shorter = rest.replace(/(?:\([^()]*\)|\.[^.()]+)$/, "");
    if (shorter === rest || !shorter) return parents;
    parents.push(shorter);
    rest = shorter;
  }
}

function checkQuote(q: ModelQuote, set: ContractSet): CheckedQuote {
  const base = { file: q.file, clauseId: clauseRef(q.clauseId), role: q.role };
  const fail = (failure: string): CheckedQuote => ({ ...base, check: "unverified", text: q.quote, failure });

  const doc = set.documents.find((d) => d.file === q.file);
  if (!doc) return fail(`${q.file} isn't in the contract set.`);
  const clause = doc.clauses.find((c) => c.id === base.clauseId);
  if (!clause) {
    // A sub-paragraph inside a clause ("12.3.3" within §12.3) isn't a clause of its own.
    // Cite the nearest parent clause, but only if the quote is in it word for word.
    for (const id of parentIds(base.clauseId)) {
      const parent = doc.clauses.find((c) => c.id === id);
      if (!parent) continue;
      const inParent = findQuote(parent.text, q.quote);
      if (inParent.found) return { ...base, clauseId: parent.id, check: "verified", text: inParent.original };
      break;
    }
    return fail(`§${base.clauseId} isn't in ${q.file}.`);
  }

  const match = findQuote(clause.text, q.quote);
  if (match.found) return { ...base, check: "verified", text: match.original };

  // Not in the cited clause. Say where it is, if anywhere, but don't move it.
  const elsewhere = set.documents.flatMap((d) =>
    d.clauses.filter((c) => findQuote(c.text, q.quote).found).map((c) => `§${c.id} of ${d.file}`),
  );
  return fail(
    elsewhere.length
      ? `Not in §${base.clauseId}; the words appear in ${elsewhere.join(", ")}.`
      : `Not found word for word anywhere in the contract set.`,
  );
}

function buildResult(
  rule: PlaybookRule,
  f: ModelFinding,
  set: ContractSet,
  scopes: CheckedDocumentScope[],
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

  // The run's one decision per missing document, applied to this rule.
  const missingDocumentChecks = scopes.map((s) => {
    const hit = s.affects.find((a) => a.ruleId === rule.id);
    return hit
      ? { document: s.document, couldChange: true, reason: hit.reason }
      : { document: s.document, couldChange: false, reason: `Outside what it could cover: ${s.covers}` };
  });
  const dependsOnMissing = missingDocumentChecks.filter((c) => c.couldChange).map((c) => c.document);

  const band = confidenceBand(f.confidence);
  const hasStandardFix = Boolean(rule.standardFix?.trim());
  const conflict = f.conflict && quotes.length >= 2;
  const routing = suggestRoute({ state: f.state, dependsOnMissing, hasStandardFix, quoteFailed, conflict });

  let label: string;
  if (quoteFailed) label = "Needs your judgment";
  else if (f.state === "flagged") label = "Flagged";
  else if (f.state === "not_found") label = "Not found";
  else if (dependsOnMissing.length) label = `Passed, depends on ${dependsOnMissing.join(" and ")} (not uploaded)`;
  else label = "Passed";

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
