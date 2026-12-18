// What a check cost (Dec 18, /run): each call's real token usage at list prices per million tokens, by the model that
// answered (a refusal can be served by a fallback model). Cache writes at 1.25× input (5-minute), reads at the listed
// rate. A model not listed is priced as Opus 5.5 and marked as such.
import type { CallUsage } from "../analyzers/claude.ts";

export interface Price {
  input: number;
  output: number;
  cacheRead: number;
}

export const PRICES: Record<string, Price> = {
  "claude-opus-5-5": { input: 4, output: 20, cacheRead: 0.2 },
  "claude-opus-5": { input: 5, output: 25, cacheRead: 0.5 },
  "claude-opus-4-8": { input: 5, output: 25, cacheRead: 0.5 },
  "claude-sonnet-5-5": { input: 2, output: 10, cacheRead: 0.1 },
};

export function priceOf(model: string): { price: Price; known: boolean } {
  const key = Object.keys(PRICES).find((k) => model === k || model.startsWith(`${k}-`));
  return key ? { price: PRICES[key], known: true } : { price: PRICES["claude-opus-5-5"], known: false };
}

/** A call's cost in dollars. */
export function callCost(u: CallUsage): number {
  const { price } = priceOf(u.model);
  return (u.inputTokens * price.input + u.cacheWriteTokens * price.input * 1.25 + u.cacheReadTokens * price.cacheRead + u.outputTokens * price.output) / 1_000_000;
}
