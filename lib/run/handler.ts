// A check run from the app (Dec 18, /run; docs/decisions/2026-12-18-landing.md, B): one sample's saved contract through
// the real pipeline, as the pipeline's own two steps, each its own request so each fits Vercel Hobby's 300 s:
//   1. scope: the documents the contract names but the set doesn't hold (code), and their scopes (one model call). It
//      takes the visitor's slot and reserves the check's expected cost, keeps the scopes in the store for an hour, and
//      returns a signed run token.
//   2. findings: needs that token (once: the scopes are taken out of the store as they're read), then one finding per
//      rule (one model call), the quote check, confidence and routing in code. It settles the reservation to the real
//      cost of both steps.
// A step that fails gives the slot back and settles to what was spent. The client sends only the sample's id: no text
// from the visitor reaches the model.
import { randomUUID } from "node:crypto";
import type { Analyzer } from "../analyzers/analyzer.ts";
import type { CallUsage } from "../analyzers/claude.ts";
import { runFindings, runScope, type ScopeStep } from "../pipeline/run.ts";
import type { PipelineOutput } from "../pipeline/types.ts";
import { checkable, playbook } from "../samples.ts";
import { DAILY_CHECKS, MONTHLY_CAP_USD, reserveSpend, returnSlot, settleSpend, takeSlot } from "./limits.ts";
import { callCost } from "./price.ts";
import type { Store } from "./store.ts";
import { signRun, verifyRun } from "./token.ts";
import { clientIp, visitorId } from "./visitor.ts";

export interface Live {
  store: Store;
  /** Hashes visitors' addresses and signs run tokens. */
  secret: string;
  analyzer: (sampleId: string, onUsage: (u: CallUsage) => void) => Analyzer;
}

/** Why checks are off, by the names of what's missing (never a value). */
export type Off = { on: false; missing: string[] };
export type Status = { on: true; dailyChecks: number; monthlyCapUsd: number; replay?: boolean } | Off;

export type PricedUsage = CallUsage & { usd: number };
export type Answer = { status: number; body: Record<string, unknown> };

const HOUR = 60 * 60 * 1000;
const runKey = (id: string) => `cc:check:run:${id}`;
/** A step stops retrying after this long, so a retry can't run past the function's 300 s. */
const RETRY_WINDOW_MS = 150_000;

const priced = (usage: CallUsage[]): PricedUsage[] => usage.map((u) => ({ ...u, usd: callCost(u) }));
const total = (usage: PricedUsage[]) => usage.reduce((n, u) => n + u.usd, 0);
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

function visitorOf(headers: Headers, secret: string) {
  // On Vercel the address is always there; locally there's none, so every local visitor is one.
  return visitorId(clientIp(headers) ?? "127.0.0.1", secret);
}

export async function startCheck({ sampleId, headers, live, now }: { sampleId: unknown; headers: Headers; live: Live; now: number }): Promise<Answer> {
  const sample = checkable.find((s) => s.id === sampleId);
  if (!sample) return { status: 400, body: { ok: false, code: "sample" } };
  const visitor = visitorOf(headers, live.secret);
  const slot = await takeSlot(live.store, visitor, now);
  if (!slot.ok) return { status: 429, body: { ok: false, code: "daily", retryAt: slot.retryAt, dailyChecks: DAILY_CHECKS } };
  const reservation = await reserveSpend(live.store, now);
  if (!reservation.ok) {
    await returnSlot(live.store, visitor, slot.member);
    return { status: 429, body: { ok: false, code: "monthly", monthlyCapUsd: MONTHLY_CAP_USD } };
  }

  const usage: CallUsage[] = [];
  const t0 = Date.now();
  let scope: ScopeStep;
  try {
    scope = await runScope({ documents: sample.documents }, playbook, live.analyzer(sample.id, (u) => usage.push(u)), { retryUntil: t0 + RETRY_WINDOW_MS });
  } catch (e) {
    const p = priced(usage);
    await settleSpend(live.store, reservation, total(p));
    await returnSlot(live.store, visitor, slot.member);
    return { status: 502, body: { ok: false, code: "failed", step: "scope", message: message(e), elapsedMs: Date.now() - t0, usage: p, usd: total(p) } };
  }
  const elapsedMs = Date.now() - t0;
  const p = priced(usage);
  const run = randomUUID();
  await live.store.exec([["SET", runKey(run), JSON.stringify(scope), "EX", 3600]]);
  const token = signRun(
    { run, sample: sample.id, visitor, member: slot.member, month: reservation.month, reserved: reservation.reserved, scopeUsd: total(p), exp: now + HOUR },
    live.secret,
  );
  return {
    status: 200,
    body: { ok: true, token, elapsedMs, usage: p, usd: total(p), missing: scope.missingDocuments.map((m) => m.name), scoped: scope.documentScopes.length },
  };
}

export async function finishCheck({ token, live, now }: { token: unknown; live: Live; now: number }): Promise<Answer> {
  const claim = typeof token === "string" ? verifyRun(token, live.secret, now) : null;
  if (!claim) return { status: 401, body: { ok: false, code: "token" } };
  const [raw] = await live.store.exec([["GETDEL", runKey(claim.run)]]);
  if (typeof raw !== "string") return { status: 409, body: { ok: false, code: "used" } };
  const sample = checkable.find((s) => s.id === claim.sample);
  if (!sample) return { status: 400, body: { ok: false, code: "sample" } };
  const scope = JSON.parse(raw) as ScopeStep;
  const reservation = { month: claim.month, reserved: claim.reserved };

  const usage: CallUsage[] = [];
  const t0 = Date.now();
  let output: PipelineOutput;
  try {
    output = await runFindings({ documents: sample.documents }, playbook, live.analyzer(sample.id, (u) => usage.push(u)), scope, {
      retryUntil: t0 + RETRY_WINDOW_MS,
    });
  } catch (e) {
    const p = priced(usage);
    await settleSpend(live.store, reservation, claim.scopeUsd + total(p));
    await returnSlot(live.store, claim.visitor, claim.member);
    return { status: 502, body: { ok: false, code: "failed", step: "findings", message: message(e), elapsedMs: Date.now() - t0, usage: p, usd: total(p) } };
  }
  const p = priced(usage);
  await settleSpend(live.store, reservation, claim.scopeUsd + total(p));
  // The documents too, so the browser keeps the check with the contract it ran on.
  return { status: 200, body: { ok: true, output, documents: sample.documents, elapsedMs: Date.now() - t0, usage: p, usd: total(p), sample: sample.id } };
}
