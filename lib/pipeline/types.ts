// The pipeline's data shapes. Everything the model returns is checked in code
// before it lands in a RuleResult.

export type RuleTag = "Required" | "Preferred";

export interface PlaybookRule {
  id: string;
  title: string;
  text: string;
  tag: RuleTag;
  /** Counsel's clause for this rule. The only legal wording ClauseCheck ever shows. */
  standardFix?: string;
  /**
   * What the rule is about, e.g. ["Customer Data"]. Playbook data, set once with the
   * standard fixes. A missing document covering a subject touches every rule that has it.
   */
  subjects: string[];
}

export interface Playbook {
  name: string;
  rules: PlaybookRule[];
}

export interface Clause {
  id: string;
  heading: string;
  text: string;
}

/** One uploaded document: an MSA, an Order Form, an exhibit. */
export interface ContractDocument {
  /** File name as uploaded, e.g. "Northwind_MSA_2026.pdf". Used as the document's id. */
  file: string;
  title: string;
  parties?: string;
  effective?: string;
  clauses: Clause[];
}

/** Everything the reviewer uploaded for one deal. */
export interface ContractSet {
  documents: ContractDocument[];
}

/** A document the contract set refers to that wasn't uploaded, e.g. "Exhibit B". */
export interface MissingDocument {
  name: string;
  /** Where it's mentioned: document file and clause id. */
  mentionedIn: { file: string; clauseId: string }[];
}

// ---- What a model returns (before any checks) ----

export type RuleState = "flagged" | "passed" | "not_found";

export interface ModelQuote {
  file: string;
  clauseId: string;
  quote: string;
  /** "conflicting" and "precedence" are only used when two documents disagree. */
  role: "primary" | "conflicting" | "precedence";
}

/**
 * The model's one answer about one missing document, made once per run: which
 * playbook subjects the contract says it covers, each with the words that say so.
 * Code matches subjects to rules.
 */
export interface MissingDocumentScope {
  /** Name exactly as on the missing-documents list, e.g. "Exhibit C". */
  document: string;
  /** One line, in the contract's terms, on what the contract says the document holds. */
  covers: string;
  /** Subjects from the playbook's list, each quoted from a clause that names the document. */
  subjects: { subject: string; file: string; clauseId: string; quote: string }[];
}

export interface CheckedDocumentScope {
  document: string;
  covers: string;
  subjects: { subject: string; quote: CheckedQuote }[];
  /** Derived in code: every rule with one of those subjects. */
  affects: { ruleId: string; reason: string }[];
}

/** One rule's view of one missing document, derived from its scope. */
export interface MissingDocumentCheck {
  document: string;
  couldChange: boolean;
  reason: string;
}

export interface ModelFinding {
  ruleId: string;
  state: RuleState;
  quotes: ModelQuote[];
  confidence: number;
  basis: string;
  reason: string;
  explain: string;
  /** True when two uploaded documents disagree on this rule. */
  conflict: boolean;
}

// ---- What the pipeline returns ----

export type ConfidenceBand = "High" | "Medium" | "Low";

export interface CheckedQuote {
  file: string;
  clauseId: string;
  role: ModelQuote["role"];
  /** "verified": found word for word in the cited clause. */
  check: "verified" | "unverified";
  /** The contract's own text for the matched span (verified), or the model's text (unverified). */
  text: string;
  /** Why the check failed, when it did. */
  failure?: string;
}

export type Route = "counsel" | "handle";

export interface RuleResult {
  ruleId: string;
  ruleTitle: string;
  tag: RuleTag;
  state: RuleState;
  /**
   * What the reviewer sees: "Flagged", "Not found", "Passed", "Needs your judgment"
   * (a quote failed the check), or "Passed, depends on Exhibit B (not uploaded)".
   */
  label: string;
  quotes: CheckedQuote[];
  /** Shown with its basis. It doesn't decide the route. */
  confidence: { score: number; band: ConfidenceBand; basis: string };
  reason: string;
  explain: string;
  /** Every missing document, with whether it could change this rule's answer and why (from its scope). */
  missingDocumentChecks: MissingDocumentCheck[];
  /** The missing documents whose scope covers this rule. On a flag, any entry routes to counsel. */
  dependsOnMissing: string[];
  conflict: boolean;
  /** From the playbook, for flags only. Never written by the model. */
  standardFix: string | null;
  /** Suggested decision. Null for passed rules that need no decision. */
  suggestedRoute: Route | null;
  /** Why that route was suggested, in plain words. */
  routeReasons: string[];
}

export interface PipelineOutput {
  ranAt: string;
  analyzer: string;
  /** Models that actually answered; differs from the analyzer's model only after a fallback. */
  servedBy: string[];
  playbook: string;
  documents: string[];
  missingDocuments: MissingDocument[];
  /** One decision per missing document, applied to every rule. */
  documentScopes: CheckedDocumentScope[];
  results: RuleResult[];
}
