import type { ConfidenceBand, Route } from "./types.ts";

/** High 85+, Medium 65–84, Low under 65 (BRIEF.md). */
export function confidenceBand(score: number): ConfidenceBand {
  if (score >= 85) return "High";
  if (score >= 65) return "Medium";
  return "Low";
}

export interface RoutingInput {
  state: "flagged" | "passed" | "not_found";
  band: ConfidenceBand;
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

  if (r.band !== "High") reasons.push(`Confidence is ${r.band}, below High.`);
  if (r.dependsOnMissing.length) {
    reasons.push(`Depends on ${r.dependsOnMissing.join(" and ")}, which wasn't uploaded.`);
  }
  if (r.state === "flagged" && !r.hasStandardFix) reasons.push("The playbook has no standard fix for this rule.");

  if (reasons.length) return { route: "counsel", reasons };
  return {
    route: "handle",
    reasons: ["High confidence, verified quote and a standard fix: the playbook's fix can go to the vendor."],
  };
}
