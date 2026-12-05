import type { ContractSet, MissingDocument, ModelFinding, PlaybookRule } from "../pipeline/types.ts";

/**
 * The one seam where a model plugs in. Contract set and playbook rules in,
 * one unchecked finding per rule out. Everything after this (quote check,
 * coverage, confidence bands, routing) is plain code in the pipeline, so
 * swapping the model or provider means writing another Analyzer, nothing more.
 */
export interface Analyzer {
  /** e.g. "anthropic:claude-opus-5-5". Recorded in every result file. */
  readonly id: string;
  analyze(request: AnalysisRequest): Promise<AnalyzerOutput>;
}

export interface AnalysisRequest {
  contractSet: ContractSet;
  /** The rules to check. On a retry, only the rules still without a valid finding. */
  rules: PlaybookRule[];
  /** Documents the contract mentions that weren't uploaded. */
  missingDocuments: MissingDocument[];
}

export interface AnalyzerOutput {
  findings: ModelFinding[];
  /** The model that actually answered (it can differ from the requested one after a fallback). */
  servedBy: string;
}
