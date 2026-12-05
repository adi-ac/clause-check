import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { Analyzer, AnalysisRequest, AnalyzerOutput, ScopeRequest } from "./analyzer.ts";
import { SCOPE_SYSTEM_PROMPT, SYSTEM_PROMPT, buildScopeMessage, buildUserMessage } from "./prompt.ts";
import type { MissingDocumentScope } from "../pipeline/types.ts";

const KEY_VARIABLE = "CLAUSECHECK_ANTHROPIC_KEY";
// Pinned so an ambient ANTHROPIC_BASE_URL can never send the key elsewhere.
const BASE_URL = "https://api.anthropic.com";

type Effort = "low" | "medium" | "high" | "xhigh" | "max";

export interface ClaudeAnalyzerOptions {
  model?: string;
  effort?: Effort;
}

const nonEmpty = <T extends string>(values: T[]) => values as [T, ...T[]];

function scopeSchema(documents: string[], subjects: string[]) {
  return z.object({
    scopes: z.array(
      z.object({
        document: z.enum(nonEmpty(documents)),
        covers: z.string(),
        subjects: z.array(
          z.object({ subject: z.enum(nonEmpty(subjects)), file: z.string(), clauseId: z.string(), quote: z.string() }),
        ),
      }),
    ),
  });
}

function findingsSchema(ruleIds: string[]) {
  // Field order is generation order: evidence first, verdict and confidence last.
  return z.object({
    findings: z.array(
      z.object({
        ruleId: z.enum(nonEmpty(ruleIds)),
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
        conflict: z.boolean(),
        basis: z.string(),
        confidence: z.number().int(),
      }),
    ),
  });
}

export function createClaudeAnalyzer(options: ClaudeAnalyzerOptions = {}): Analyzer {
  const model = options.model ?? "claude-opus-5-5";
  const effort = options.effort ?? "high";

  const apiKey = process.env[KEY_VARIABLE];
  if (!apiKey) {
    throw new Error(`${KEY_VARIABLE} is not set. In cloud sessions it comes from the ClauseCheck environment.`);
  }
  const client = new Anthropic({ apiKey, baseURL: BASE_URL });

  /** One structured-output call; returns the parsed object and the model that answered. */
  async function call<S extends z.ZodType>(step: string, schema: S, system: string, user: string) {
    const stream = client.beta.messages.stream({
      model,
      max_tokens: 64000,
      // Server-side refusal fallback: a declined request is re-run on a fallback model.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort, format: betaZodOutputFormat(schema) },
      system,
      messages: [{ role: "user", content: user }],
    });
    const message = await stream.finalMessage();

    if (message.stop_reason === "refusal") {
      throw new Error(`The model declined the ${step} request (category: ${message.stop_details?.category ?? "unspecified"}).`);
    }
    if (message.stop_reason === "max_tokens") {
      throw new Error(`The model ran out of output tokens during ${step}.`);
    }
    const text = message.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    const parsed = schema.safeParse(JSON.parse(text));
    if (!parsed.success) throw new Error(`The ${step} answer didn't match the schema: ${parsed.error.message}`);

    const u = message.usage;
    console.error(`[claude] ${step}, ${message.model}: ${u.input_tokens} input tokens, ${u.output_tokens} output tokens`);
    return { data: parsed.data as z.infer<S>, servedBy: message.model };
  }

  return {
    id: `anthropic:${model}`,

    async scopeMissingDocuments(req: ScopeRequest) {
      const subjects = [...new Set(req.rules.flatMap((r) => r.subjects))];
      const schema = scopeSchema(req.missingDocuments.map((m) => m.name), subjects);
      const { data, servedBy } = await call("document scopes", schema, SCOPE_SYSTEM_PROMPT, buildScopeMessage(req));
      return { scopes: data.scopes as MissingDocumentScope[], servedBy };
    },

    async analyze(req: AnalysisRequest): Promise<AnalyzerOutput> {
      if (req.rules.length === 0) return { findings: [], servedBy: model };
      const schema = findingsSchema(req.rules.map((r) => r.id));
      const { data, servedBy } = await call("findings", schema, SYSTEM_PROMPT, buildUserMessage(req));
      return { findings: data.findings, servedBy };
    },
  };
}
