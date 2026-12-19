"use client";
// /run: pick a contract (a sample's, or a published agreement with no saved run yet), run it through the real pipeline on the server as two short calls (scope, then
// findings; lib/run/handler.ts), show each step's time, tokens and cost and the total, and save the result in this
// browser (lib/checks.ts), where /review?run=u-… opens it (from this page's list; the review doesn't list checks). The page asks the server first whether
// checks are on, and names what's missing when they aren't (variable names only).
import { useEffect, useRef, useState } from "react";
import { checkedLabel, deleteCheck, frees, listChecks, saveCheck, type Check, type StepTiming } from "../../lib/checks.ts";
import type { PipelineOutput } from "../../lib/pipeline/types.ts";
import { Lockup } from "../review/shared.tsx";
import { ThemeSwitch } from "../review/theme-switch.tsx";

type SampleItem = { id: string; vendor: string; title: string; clauses: number };
type Status = { on: true; dailyChecks: number; monthlyCapUsd: number; replay?: boolean } | { on: false; missing: string[] } | null;
type StepState = { state: "waiting" } | { state: "running"; startedAt: number } | { state: "done"; t: StepTiming } | { state: "failed"; t?: StepTiming };
type Usage = StepTiming["usage"];

const WORDS = {
  title: "Run a check",
  lede: "Runs one contract through the real pipeline on the server, as two calls that each fit in 300 seconds, and saves the result in this browser, where it opens in the review from the list below. Download a run to keep it as a file.",
  off: "Checks are off: this deployment doesn’t have",
  replay: "Replay: each step answers with the saved run, without the API (local only).",
  pick: "Contract",
  run: "Run the check",
  running: "Running…",
  steps: ["Documents not uploaded, and their scopes", "Findings for each rule, the quote check and routing"],
  total: "Total",
  open: "Open in the review",
  saved: "Saved in this browser.",
  failed: "The check didn’t finish. Nothing was saved.",
  mine: "Your checks",
  none: "No checks in this browser yet.",
  remove: "Remove",
  download: "Download run",
};

/** The check's run as a file, the pipeline's output as `npm run analyze` writes it (runs/…results.json), so a run made
 *  here can be saved in the repo and compared with a key. */
function downloadRun(c: Check) {
  const stamp = c.savedAt.slice(0, 16).replace(/[-:]/g, "").replace("T", "-");
  const url = URL.createObjectURL(new Blob([JSON.stringify(c.run, null, 2) + "\n"], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${c.sampleId}-${stamp}.results.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const secs = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
const usd = (n: number) => `$${n.toFixed(n < 1 ? 3 : 2)}`;
const tokens = (u: Usage) => {
  const inp = u.reduce((n, x) => n + x.inputTokens + x.cacheWriteTokens + x.cacheReadTokens, 0);
  const out = u.reduce((n, x) => n + x.outputTokens, 0);
  return `${inp.toLocaleString("en-US")} in · ${out.toLocaleString("en-US")} out`;
};

export function RunCheck({ samples }: { samples: SampleItem[] }) {
  const [status, setStatus] = useState<Status>(null);
  const [pick, setPick] = useState(samples[0].id);
  const [steps, setSteps] = useState<[StepState, StepState]>([{ state: "waiting" }, { state: "waiting" }]);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState<Check | null>(null);
  const [mine, setMine] = useState<Check[]>([]);
  const [now, setNow] = useState(0);
  const [announce, setAnnounce] = useState("");
  const startedAt = useRef(0);

  useEffect(() => {
    fetch("/api/run", { cache: "no-store" })
      .then((r) => r.json())
      .then(setStatus, () => setStatus({ on: false, missing: ["the run API"] }));
    listChecks().then(setMine, () => setMine([]));
  }, []);
  // The running step's clock.
  useEffect(() => {
    if (!busy) return;
    const t = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(t);
  }, [busy]);

  async function post(path: string, body: unknown) {
    const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const json = (await res.json().catch(() => ({ ok: false, code: "failed", message: `The server answered ${res.status}.` }))) as Record<string, unknown>;
    return json;
  }

  function why(b: Record<string, unknown>) {
    if (b.code === "daily") return `You’ve used today’s ${b.dailyChecks} checks. The next one frees ${frees(Number(b.retryAt))}.`;
    if (b.code === "monthly") return `Checks are paused for this month: the $${b.monthlyCapUsd} cap is reached. The samples still work.`;
    if (b.code === "off") return `${WORDS.off} a key or a store.`;
    if (b.code === "used") return "That check’s second step already ran or expired. Run it again.";
    return `${WORDS.failed}${b.message ? ` ${b.message}` : ""}`;
  }

  async function run() {
    setBusy(true);
    setProblem(null);
    setDone(null);
    setAnnounce("");
    startedAt.current = Date.now();
    const s0 = Date.now();
    setSteps([{ state: "running", startedAt: s0 }, { state: "waiting" }]);
    const a = await post("/api/run/scope", { sample: pick });
    const t0: StepTiming = { waitedMs: Date.now() - s0, serverMs: Number(a.elapsedMs ?? 0), usd: Number(a.usd ?? 0), usage: (a.usage as Usage) ?? [] };
    if (!a.ok) {
      // Refused before it ran (a limit, or checks off): nothing failed, nothing ran.
      const refused = a.code === "daily" || a.code === "monthly" || a.code === "off" || a.code === "sample";
      setSteps([refused ? { state: "waiting" } : { state: "failed", t: a.usage ? t0 : undefined }, { state: "waiting" }]);
      setProblem(why(a));
      setBusy(false);
      return;
    }
    setAnnounce(`Step 1 done in ${secs(t0.waitedMs)}.`);
    const s1 = Date.now();
    setSteps([{ state: "done", t: t0 }, { state: "running", startedAt: s1 }]);
    const b = await post("/api/run/findings", { token: a.token });
    const t1: StepTiming = { waitedMs: Date.now() - s1, serverMs: Number(b.elapsedMs ?? 0), usd: Number(b.usd ?? 0), usage: (b.usage as Usage) ?? [] };
    if (!b.ok) {
      setSteps([{ state: "done", t: t0 }, { state: "failed", t: b.usage ? t1 : undefined }]);
      setProblem(why(b));
      setBusy(false);
      return;
    }
    setSteps([{ state: "done", t: t0 }, { state: "done", t: t1 }]);
    const sample = samples.find((x) => x.id === pick)!;
    const check: Check = {
      id: `u-${crypto.randomUUID()}`,
      sampleId: pick,
      vendor: sample.vendor,
      run: b.output as PipelineOutput,
      documents: b.documents as Check["documents"],
      savedAt: new Date().toISOString(),
      steps: { scope: t0, findings: t1 },
      totalMs: Date.now() - startedAt.current,
      usd: t0.usd + t1.usd,
    };
    await saveCheck(check);
    setDone(check);
    setMine(await listChecks());
    setAnnounce(`Done in ${secs(check.totalMs)}. ${WORDS.saved}`);
    setBusy(false);
  }

  const on = status?.on === true;
  const total = steps.every((s) => s.state === "done") ? steps.map((s) => (s.state === "done" ? s.t : null)) : null;

  return (
    <div className="min-h-dvh bg-page type-ui text-ink">
      <header className="app-bar sticky top-0 z-30 pt-(--header-pad-top)">
        <div className="mx-auto flex h-(--header-h) max-w-[720px] items-center justify-between px-6">
          <Lockup />
          <ThemeSwitch />
        </div>
      </header>
      <main className="mx-auto max-w-[720px] px-6 pt-(--doc-page-top) pb-24">
        <h1 className="type-heading-lg text-ink">{WORDS.title}</h1>
        <p className="mt-2 max-w-[60ch] text-pretty text-muted">{WORDS.lede}</p>
        {status && !status.on && (
          <p className="mt-4 text-error">
            {WORDS.off} {status.missing.map((m, i) => <span key={m}>{i > 0 && ", "}<code className="font-mono text-[13px]">{m}</code></span>)}.
          </p>
        )}
        {status?.on && (
          <p className="mt-4 text-muted">
            {status.replay ? WORDS.replay : `Up to ${status.dailyChecks} checks a visitor a day, $${status.monthlyCapUsd} of API spend a month.`}
          </p>
        )}

        <fieldset className="mt-8" disabled={busy || !on}>
          <legend className="type-eyebrow text-faint">{WORDS.pick}</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {samples.map((s) => (
              <label key={s.id} className={`flex cursor-pointer items-start gap-3 rounded-note border px-3.5 py-3 ${pick === s.id ? "border-ink bg-surface" : "border-card-edge bg-surface hover:border-line-2"}`}>
                <input type="radio" name="sample" value={s.id} checked={pick === s.id} onChange={() => setPick(s.id)} className="mt-1 accent-ink" />
                <span>
                  <span className="block font-medium text-ink">{s.vendor}</span>
                  <span className="block text-muted">{s.title} · {s.clauses} clauses</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <button
          type="button"
          onClick={run}
          disabled={busy || !on}
          className="mt-6 h-11 cursor-pointer rounded-full bg-decided-bg px-5 font-medium text-decided-fg disabled:cursor-default disabled:opacity-40"
        >
          {busy ? WORDS.running : WORDS.run}
        </button>

        <table className="mt-8 w-full border-collapse text-left tabular-nums">
          <thead>
            <tr className="type-eyebrow text-faint">
              <th className="py-2 pr-3 font-[inherit]">Step</th>
              <th className="py-2 pr-3 font-[inherit]">Time</th>
              <th className="py-2 pr-3 font-[inherit]">Tokens</th>
              <th className="py-2 font-[inherit]">Cost</th>
            </tr>
          </thead>
          <tbody>
            {steps.map((s, i) => (
              <tr key={i} className="border-t border-line align-top">
                <td className="py-3 pr-3">{i + 1}. {WORDS.steps[i]}</td>
                <td className="py-3 pr-3 whitespace-nowrap">
                  {s.state === "running" && <span>{secs(Math.max(0, now - s.startedAt))}</span>}
                  {s.state === "done" && (
                    <>
                      {secs(s.t.waitedMs)}
                      <span className="block text-muted">server {secs(s.t.serverMs)}</span>
                    </>
                  )}
                  {s.state === "failed" && <span className="text-error">failed{s.t ? ` after ${secs(s.t.waitedMs)}` : ""}</span>}
                  {s.state === "waiting" && <span className="text-faint">—</span>}
                </td>
                <td className="py-3 pr-3">{(s.state === "done" || (s.state === "failed" && s.t)) && s.t ? (s.t.usage.length ? tokens(s.t.usage) : "no model call") : ""}</td>
                <td className="py-3">{(s.state === "done" || s.state === "failed") && s.t ? usd(s.t.usd) : ""}</td>
              </tr>
            ))}
            {total && (
              <tr className="border-t border-line font-semibold">
                <td className="py-3 pr-3">{WORDS.total}</td>
                <td className="py-3 pr-3">{done ? secs(done.totalMs) : ""}</td>
                <td className="py-3 pr-3">{tokens(total.flatMap((t) => t!.usage))}</td>
                <td className="py-3">{usd(total.reduce((n, t) => n + t!.usd, 0))}</td>
              </tr>
            )}
          </tbody>
        </table>
        {total && total.some((t) => t!.usage.some((u) => u.model)) && (
          <p className="mt-2 text-muted">Answered by {[...new Set(total.flatMap((t) => t!.usage.map((u) => u.model)))].join(", ")}; Opus 5.5 at $4 in and $20 out per million tokens.</p>
        )}

        <div role="status" aria-live="polite" className="sr-only">{announce}</div>
        {problem && <p role="alert" className="mt-4 text-error">{problem}</p>}
        {done && (
          <p className="mt-4">
            {WORDS.saved}{" "}
            <a href={`/review?run=${done.id}`} className="font-medium underline underline-offset-4">{WORDS.open}</a>
            {" · "}
            <button type="button" onClick={() => downloadRun(done)} className="cursor-pointer font-medium underline underline-offset-4">{WORDS.download}</button>
          </p>
        )}

        <section className="mt-12">
          <h2 className="type-eyebrow text-faint">{WORDS.mine}</h2>
          {mine.length === 0 ? (
            <p className="mt-2 text-muted">{WORDS.none}</p>
          ) : (
            <ul className="mt-2 divide-y divide-line">
              {mine.map((c) => (
                <li key={c.id} className="flex items-baseline justify-between gap-4 py-3">
                  <a href={`/review?run=${c.id}`} className="min-w-0">
                    <span className="block font-medium text-ink underline-offset-4 hover:underline">{samples.find((x) => x.id === c.sampleId)?.vendor ?? c.vendor}</span>
                    <span className="block text-muted tabular-nums">{checkedLabel(c.savedAt)} · {secs(c.totalMs)} · {usd(c.usd)}</span>
                  </a>
                  <button type="button" className="ml-auto shrink-0 cursor-pointer text-muted hover:text-ink" onClick={() => downloadRun(c)}>
                    {WORDS.download}
                  </button>
                  <button
                    type="button"
                    className="shrink-0 cursor-pointer text-muted hover:text-ink"
                    onClick={async () => {
                      await deleteCheck(c.id);
                      setMine(await listChecks());
                    }}
                  >
                    {WORDS.remove}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
