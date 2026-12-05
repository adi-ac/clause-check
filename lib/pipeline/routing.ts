import type { ConfidenceBand, Route } from "./types.ts";

/** High 85+, Medium 65–84, Low under 65 (BRIEF.md). For display only: the band doesn't route. */
export function confidenceBand(score: number): ConfidenceBand {
  if (score >= 85) return "High";
  if (score >= 65) return "Medium";
  return "Low";
}

/** Only structured facts the pipeline reports. The confidence percentage is deliberately absent. */
export interface RoutingInput {
  state: "flagged" | "passed" | "not_found";
  dependsOnMissing: string[];
  hasStandardFix: boolean;
  quoteFailed: boolean;
  conflict: boolean;
}

/**
 * The suggested decision, by how much judgment the fix takes (BRIEF.md, Routing).
 * Counsel when any counsel condition holds; otherwise "I'll handle it".
 * Passed rules get no decision unless a quote failed or documents conflict.
 */
export function suggestRoute(r: RoutingInput): { route: Route | null; reasons: string[] } {
  const reasons: string[] = [];
  if (r.state === "not_found") reasons.push("No clause covers this rule.");
  if (r.quoteFailed) reasons.push("A quote failed the word-for-word check.");
  if (r.conflict) reasons.push("Two documents disagree; counsel decides which wins.");

  if (r.state === "passed") {
    return reasons.length ? { route: "counsel", reasons } : { route: null, reasons: [] };
  }

  if (r.dependsOnMissing.length) {
    reasons.push(`${r.dependsOnMissing.join(" and ")} could change this answer and ${r.dependsOnMissing.length > 1 ? "weren't" : "wasn't"} uploaded.`);
  }
  if (r.state === "flagged" && !r.hasStandardFix) reasons.push("The playbook has no standard fix for this rule.");

  if (reasons.length) return { route: "counsel", reasons };
  return {
    route: "handle",
    reasons: ["Verified quote, no missing document that could change it, and a standard fix the reviewer can send."],
  };
}
