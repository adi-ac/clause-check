import type {
  CheckedDocumentScope,
  ContractSet,
  MissingDocument,
  MissingDocumentScope,
  ModelFinding,
  PlaybookRule,
} from "../pipeline/types.ts";

/**
 * The one seam where a model plugs in. Contract set and playbook rules in,
 * unchecked answers out, in two steps:
 *   1. scopeMissingDocuments: once per run, what each missing document could
 *      cover and which rules that falls on.
 *   2. analyze: one finding per rule, given those scopes as settled.
 * Everything after (quote check, coverage, applying scopes, routing) is plain
 * code in the pipeline, so swapping the model or provider means writing
 * another Analyzer, nothing more.
 */
export interface Analyzer {
  /** e.g. "anthropic:claude-opus-5-5". Recorded in every result file. */
  readonly id: string;
  scopeMissingDocuments(request: ScopeRequest): Promise<{ scopes: MissingDocumentScope[]; servedBy: string }>;
  analyze(request: AnalysisRequest): Promise<AnalyzerOutput>;
}

export interface ScopeRequest {
  contractSet: ContractSet;
  rules: PlaybookRule[];
  /** Never empty: the pipeline skips this step when nothing is missing. */
  missingDocuments: MissingDocument[];
}

export interface AnalysisRequest {
  contractSet: ContractSet;
  /** The rules to check. On a retry, only the rules still without a valid finding. */
  rules: PlaybookRule[];
  missingDocuments: MissingDocument[];
  /** Checked scopes from step 1, one per missing document. */
  documentScopes: CheckedDocumentScope[];
}

export interface AnalyzerOutput {
  findings: ModelFinding[];
  /** The model that actually answered (it can differ from the requested one after a fallback). */
  servedBy: string;
}
