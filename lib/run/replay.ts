// A stand-in analyzer for trying /run locally without the API (Dec 18): it answers each step with the sample's saved
// run, after a short wait, and reports a made-up usage marked "replay". Used only when CLAUSECHECK_REPLAY=1 and the app
// isn't on Vercel (live.ts), never in a deployment.
import type { Analyzer } from "../analyzers/analyzer.ts";
import type { CallUsage } from "../analyzers/claude.ts";
import type { PipelineOutput } from "../pipeline/types.ts";

export const REPLAY_MODEL = "replay";
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function replayAnalyzer(run: PipelineOutput, onUsage: (u: CallUsage) => void, delayMs = { scope: 1500, findings: 3000 }): Analyzer {
  return {
    id: "replay:saved-run",
    async scopeMissingDocuments() {
      await wait(delayMs.scope);
      onUsage({ step: "document scopes", model: REPLAY_MODEL, inputTokens: 0, outputTokens: 0, cacheWriteTokens: 0, cacheReadTokens: 0 });
      return {
        servedBy: REPLAY_MODEL,
        scopes: run.documentScopes.map((s) => ({
          document: s.document,
          covers: s.covers,
          subjects: s.subjects.map((x) => ({ subject: x.subject, file: x.quote.file, clauseId: x.quote.clauseId, quote: x.quote.text })),
        })),
      };
    },
    async analyze(req) {
      await wait(delayMs.findings);
      onUsage({ step: "findings", model: REPLAY_MODEL, inputTokens: 0, outputTokens: 0, cacheWriteTokens: 0, cacheReadTokens: 0 });
      const wanted = new Set(req.rules.map((r) => r.id));
      return {
        servedBy: REPLAY_MODEL,
        findings: run.results
          .filter((r) => wanted.has(r.ruleId))
          .map((r) => ({
            ruleId: r.ruleId,
            state: r.state,
            quotes: r.quotes.map((q) => ({ file: q.file, clauseId: q.clauseId, quote: q.text, role: q.role })),
            confidence: r.confidence.score,
            basis: r.confidence.basis,
            reason: r.reason,
            explain: r.explain,
            conflict: r.conflict,
          })),
      };
    },
  };
}
