import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { Analyzer, AnalysisRequest, AnalyzerOutput } from "./analyzer.ts";
import { SYSTEM_PROMPT, buildUserMessage } from "./prompt.ts";

const KEY_VARIABLE = "CLAUSECHECK_ANTHROPIC_KEY";
// Pinned so an ambient ANTHROPIC_BASE_URL can never send the key elsewhere.
const BASE_URL = "https://api.anthropic.com";

export interface ClaudeAnalyzerOptions {
  model?: string;
  effort?: "low" | "medium" | "high" | "xhigh" | "max";
}

function findingsSchema(ruleIds: [string, ...string[]], missingNames: string[]) {
  const documentName = missingNames.length ? z.enum(missingNames as [string, ...string[]]) : z.string();
  // Field order is generation order: evidence first, verdict and confidence last.
  const Finding = z.object({
    ruleId: z.enum(ruleIds),
    quotes: z.array(
      z.object({
        file: z.string(),
        clauseId: z.string(),
        quote: z.string(),
        role: z.enum(["primary", "conflicting", "precedence"]),
      }),
    ),
    state: z.enum(["flagged", "passed", "not_found"]),
    reason: z.string(),
    explain: z.string(),
    missingDocumentChecks: z.array(
      z.object({ document: documentName, couldChange: z.boolean(), reason: z.string() }),
    ),
    conflict: z.boolean(),
    basis: z.string(),
    confidence: z.number().int(),
  });
  return z.object({ findings: z.array(Finding) });
}

export function createClaudeAnalyzer(options: ClaudeAnalyzerOptions = {}): Analyzer {
  const model = options.model ?? "claude-opus-5-5";
  const effort = options.effort ?? "high";

  const apiKey = process.env[KEY_VARIABLE];
  if (!apiKey) {
    throw new Error(`${KEY_VARIABLE} is not set. In cloud sessions it comes from the ClauseCheck environment.`);
  }
  const client = new Anthropic({ apiKey, baseURL: BASE_URL });

  return {
    id: `anthropic:${model}`,

    async analyze(req: AnalysisRequest): Promise<AnalyzerOutput> {
      const ids = req.rules.map((r) => r.id);
      if (ids.length === 0) return { findings: [], servedBy: model };
      const Schema = findingsSchema(
        ids as [string, ...string[]],
        req.missingDocuments.map((m) => m.name),
      );

      const stream = client.beta.messages.stream({
        model,
        max_tokens: 64000,
        // Server-side refusal fallback: a declined request is re-run on a fallback model.
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: { effort, format: betaZodOutputFormat(Schema) },
        system: SYSTEM_PROMPT,
        messages: [{ role: "user", content: buildUserMessage(req) }],
      });
      const message = await stream.finalMessage();

      if (message.stop_reason === "refusal") {
        const category = message.stop_details?.category ?? "unspecified";
        throw new Error(`The model declined the request (category: ${category}).`);
      }
      if (message.stop_reason === "max_tokens") {
        throw new Error("The model ran out of output tokens before finishing the findings.");
      }

      const text = message.content
        .map((block) => (block.type === "text" ? block.text : ""))
        .join("");
      const parsed = Schema.safeParse(JSON.parse(text));
      if (!parsed.success) {
        throw new Error(`The model's findings didn't match the schema: ${parsed.error.message}`);
      }

      const u = message.usage;
      console.error(
        `[claude] ${message.model}: ${u.input_tokens} input tokens, ${u.output_tokens} output tokens, stop: ${message.stop_reason}`,
      );
      return { findings: parsed.data.findings, servedBy: message.model };
    },
  };
}
