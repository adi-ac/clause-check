// What a check runs on (Dec 18, /run), from the environment. Real checks need both:
// - CLAUSECHECK_ANTHROPIC_KEY, the API key (the name the analyzer already reads; only the name is ever used here);
// - the Upstash store, which the Vercel Marketplace integration sets as KV_REST_API_URL and KV_REST_API_TOKEN.
// Without either, checks are off and the page says so. CLAUSECHECK_VISITOR_SECRET, if set, hashes addresses and signs
// run tokens; otherwise the store's token does (already a server-only secret).
// Locally, CLAUSECHECK_REPLAY=1 (never on Vercel) runs on an in-memory store and answers each step with the sample's
// saved run, to try the page without the API.
import { createClaudeAnalyzer } from "../analyzers/claude.ts";
import { samples } from "../samples.ts";
import type { Live, Status } from "./handler.ts";
import { DAILY_CHECKS, MONTHLY_CAP_USD } from "./limits.ts";
import { replayAnalyzer } from "./replay.ts";
import { memoryStore, storeConfig, upstashStore } from "./store.ts";

export const KEY_VARIABLE = "CLAUSECHECK_ANTHROPIC_KEY";
const STORE_VARIABLES = ["KV_REST_API_URL", "KV_REST_API_TOKEN"];

let replayStore: ReturnType<typeof memoryStore> | null = null;

function replayOn(env: NodeJS.ProcessEnv) {
  return env.CLAUSECHECK_REPLAY === "1" && !env.VERCEL;
}

export function liveFrom(env: NodeJS.ProcessEnv): Live | null {
  if (replayOn(env)) {
    replayStore ??= memoryStore();
    return {
      store: replayStore,
      secret: "replay",
      analyzer: (id, onUsage) => {
        // Replay answers with a saved run; a contract without one (Greenhouse, Traceable) can't be replayed.
        const run = samples.find((s) => s.id === id)?.run;
        if (!run) throw new Error("No saved run to replay for this contract; run it on Vercel instead.");
        return replayAnalyzer(run, onUsage);
      },
    };
  }
  const store = storeConfig(env);
  if (!env[KEY_VARIABLE] || !store) return null;
  return {
    store: upstashStore(store),
    secret: env.CLAUSECHECK_VISITOR_SECRET ?? store.token,
    // The saved runs' settings (Opus 5.5 at high effort), with a timeout and no SDK retry, so a call ends inside the
    // function's 300 s.
    analyzer: (_id, onUsage) => createClaudeAnalyzer({ model: "claude-opus-5-5", effort: "high", onUsage, timeoutMs: 270_000, maxRetries: 0 }),
  };
}

export function statusFrom(env: NodeJS.ProcessEnv): Status {
  if (replayOn(env)) return { on: true, dailyChecks: DAILY_CHECKS, monthlyCapUsd: MONTHLY_CAP_USD, replay: true };
  const missing = [...(env[KEY_VARIABLE] ? [] : [KEY_VARIABLE]), ...(storeConfig(env) ? [] : STORE_VARIABLES)];
  return missing.length ? { on: false, missing } : { on: true, dailyChecks: DAILY_CHECKS, monthlyCapUsd: MONTHLY_CAP_USD };
}
