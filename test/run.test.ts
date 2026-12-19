// Checks run from the app (Dec 18, /run): the limits, the run token, the vendor's name, and the two steps end to end on
// an in-memory store with the replay analyzer (no API).
import { strict as assert } from "node:assert";
import { test } from "node:test";
import { samples } from "../lib/samples.ts";
import { finishCheck, startCheck, type Live } from "../lib/run/handler.ts";
import { DAILY_CHECKS, RESERVE_USD, monthSpend, reserveSpend, takeSlot } from "../lib/run/limits.ts";
import { callCost } from "../lib/run/price.ts";
import { replayAnalyzer } from "../lib/run/replay.ts";
import { memoryStore } from "../lib/run/store.ts";
import { frees } from "../lib/checks.ts";
import { signRun, verifyRun } from "../lib/run/token.ts";

const now = Date.UTC(2026, 11, 18, 12);
const live = (fail = false): Live & { store: ReturnType<typeof memoryStore> } => ({
  store: memoryStore(),
  secret: "test",
  analyzer: (id, onUsage) => {
    const a = replayAnalyzer(samples.find((s) => s.id === id)!.run, onUsage, { scope: 0, findings: 0 });
    return fail ? { ...a, analyze: async () => Promise.reject(new Error("boom")) } : a;
  },
});
const headers = new Headers({ "x-real-ip": "203.0.113.7" });

test("a visitor gets 3 checks a day, then a time the next one frees", async () => {
  const store = memoryStore();
  for (let i = 0; i < DAILY_CHECKS; i++) assert.equal((await takeSlot(store, "v", now + i)).ok, true);
  const refused = await takeSlot(store, "v", now + 10);
  assert.equal(refused.ok, false);
  assert.equal(!refused.ok && refused.retryAt, now + 24 * 60 * 60 * 1000);
  assert.equal((await takeSlot(store, "v", now + 24 * 60 * 60 * 1000 + 1)).ok, true);
});

test("the month's reservations stop at the cap", async () => {
  const store = memoryStore();
  const fits = Math.floor(25 / RESERVE_USD);
  for (let i = 0; i < fits; i++) assert.equal((await reserveSpend(store, now)).ok, true);
  assert.equal((await reserveSpend(store, now)).ok, false);
  assert.ok((await monthSpend(store, now)) <= 25);
});

test("a run token is ours, unchanged and unexpired", () => {
  const claim = { run: "r", sample: "northwind", visitor: "v", member: "m", month: "x", reserved: 1, scopeUsd: 0, exp: now + 1000 };
  const t = signRun(claim, "s");
  assert.deepEqual(verifyRun(t, "s", now), claim);
  assert.equal(verifyRun(t, "other", now), null);
  assert.equal(verifyRun(t, "s", now + 1000), null);
  const [body, mac] = t.split(".");
  const forged = Buffer.from(JSON.stringify({ ...claim, sample: "polytomic" })).toString("base64url");
  assert.equal(verifyRun(`${forged}.${mac}`, "s", now), null);
  assert.ok(body);
});

test("Opus 5.5 at list prices: $4 in, $20 out per million", () => {
  assert.equal(callCost({ step: "x", model: "claude-opus-5-5", inputTokens: 1_000_000, outputTokens: 1_000_000, cacheWriteTokens: 0, cacheReadTokens: 0 }), 24);
});

for (const s of samples) {
  test(`${s.id}: the two steps give the saved run's states and routes, and the token works once`, async () => {
    const l = live();
    const a = await startCheck({ sampleId: s.id, headers, live: l, now });
    assert.equal(a.status, 200);
    const b = await finishCheck({ token: a.body.token, live: l, now });
    assert.equal(b.status, 200);
    const out = (b.body.output as typeof s.run).results.map((r) => [r.ruleId, r.state, r.suggestedRoute]);
    assert.deepEqual(out, s.run.results.map((r) => [r.ruleId, r.state, r.suggestedRoute]));
    assert.equal((await finishCheck({ token: a.body.token, live: l, now })).status, 409);
  });
}

test("a failed step gives the slot back; an unknown sample or token is refused", async () => {
  const l = live(true);
  for (let i = 0; i < DAILY_CHECKS + 2; i++) {
    const a = await startCheck({ sampleId: "northwind", headers, live: l, now: now + i });
    assert.equal(a.status, 200, `start ${i}`);
    assert.equal((await finishCheck({ token: a.body.token, live: l, now: now + i })).status, 502);
  }
  assert.equal((await startCheck({ sampleId: "nope", headers, live: l, now })).status, 400);
  assert.equal((await finishCheck({ token: "x.y", live: l, now })).status, 401);
});

test("the next check frees today or tomorrow, said with its day", () => {
  const base = new Date(2026, 11, 18, 15, 41).getTime();
  assert.match(frees(new Date(2026, 11, 18, 22, 5).getTime(), base), /^today at 10:05\sPM$/);
  assert.match(frees(new Date(2026, 11, 19, 11, 3).getTime(), base), /^tomorrow at 11:03\sAM$/);
});

// Dec 19: published agreements with no saved run (Greenhouse, Traceable) can be checked from /run.
import { checkable } from "../lib/samples.ts";
import { findMissingDocuments } from "../lib/pipeline/missing-documents.ts";
import type { Analyzer } from "../lib/analyzers/analyzer.ts";

for (const id of ["greenhouse", "traceable"]) {
  test(`${id}: /run can check it though no saved run exists`, async () => {
    const c = checkable.find((x) => x.id === id)!;
    assert.ok(c && !samples.some((s) => s.id === id));
    const missing = findMissingDocuments({ documents: c.documents });
    // A stub model: each missing document covers nothing, every rule not found.
    const stub = (onUsage: (u: Parameters<Parameters<Live["analyzer"]>[1]>[0]) => void): Analyzer => ({
      id: "stub",
      async scopeMissingDocuments() {
        onUsage({ step: "document scopes", model: "stub", inputTokens: 0, outputTokens: 0, cacheWriteTokens: 0, cacheReadTokens: 0 });
        return { servedBy: "stub", scopes: missing.map((m) => ({ document: m.name, covers: "Nothing the playbook asks about.", subjects: [] })) };
      },
      async analyze(req) {
        onUsage({ step: "findings", model: "stub", inputTokens: 0, outputTokens: 0, cacheWriteTokens: 0, cacheReadTokens: 0 });
        return {
          servedBy: "stub",
          findings: req.rules.map((r) => ({ ruleId: r.id, state: "not_found" as const, quotes: [], confidence: 50, basis: "Stub.", reason: "Stub.", explain: "Stub.", conflict: false })),
        };
      },
    });
    const l: Live = { store: memoryStore(), secret: "test", analyzer: (_id, onUsage) => stub(onUsage) };
    const a = await startCheck({ sampleId: id, headers, live: l, now });
    assert.equal(a.status, 200, JSON.stringify(a.body));
    const b = await finishCheck({ token: (a.body as { token: string }).token, live: l, now: now + 1000 });
    assert.equal(b.status, 200, JSON.stringify(b.body));
    assert.equal((b.body as { documents: unknown[] }).documents.length, 1);
  });
}
