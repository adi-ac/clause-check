// Checks run from the app, kept in this browser only (Dec 18; BRIEF.md: a check is kept only in the visitor's browser).
// A check (the run, the documents it ran on, the vendor's name, its timings and cost) is a record in IndexedDB, under an
// id like "u-3f2a…", so /review?run=u-… opens it beside the saved samples, listed as "Your checks". Its decisions are in
// localStorage under clausecheck-decisions:<id>, read once when the review opens and written on every change.
import type { ContractDocument, PipelineOutput } from "./pipeline/types.ts";

export interface StepTiming {
  /** What the reader waited for the step, in the browser. */
  waitedMs: number;
  /** The step's own time on the server (the model calls and the code after them). */
  serverMs: number;
  usd: number;
  usage: { step: string; model: string; inputTokens: number; outputTokens: number; cacheWriteTokens: number; cacheReadTokens: number; usd: number }[];
}

export interface Check {
  id: string;
  /** The sample whose saved contract it ran on. */
  sampleId: string;
  /** The sample's company as the samples show it ("1Password SaaS Manager"), for the header and the brief. */
  vendor: string;
  run: PipelineOutput;
  documents: ContractDocument[];
  savedAt: string;
  steps: { scope: StepTiming; findings: StepTiming };
  totalMs: number;
  usd: number;
}

export const CHECKS_HEADING = "Your checks";
export const isCheckId = (id: string | undefined) => !!id && /^u-[\w-]+$/.test(id);

const DB = "clausecheck";
const STORE = "checks";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export const saveCheck = (c: Check) => tx("readwrite", (s) => s.put(c)).then(() => undefined);
export const getCheck = (id: string) => tx<Check | undefined>("readonly", (s) => s.get(id) as IDBRequest<Check | undefined>);
export async function listChecks(): Promise<Check[]> {
  if (typeof indexedDB === "undefined") return [];
  const all = await tx<Check[]>("readonly", (s) => s.getAll() as IDBRequest<Check[]>);
  return all.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}
export async function deleteCheck(id: string) {
  await tx("readwrite", (s) => s.delete(id));
  localStorage.removeItem(decisionsKey(id));
}

export const decisionsKey = (id: string) => `clausecheck-decisions:${id}`;

/** "Checked Dec 18, 2:32 PM": a check's second line in the lists, so two checks of one contract can be told apart. */
export function checkedLabel(savedAt: string) {
  const d = new Date(savedAt);
  return `Checked ${d.toLocaleDateString("en-US", { month: "short", day: "numeric" })}, ${d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
}

/** A check as the review's list of contracts holds it (the sidebar and the picker), named as its sample is named there
 *  (`name`, the sample's short name: "1Password", Dec 18; it was the parties line's, "Trelica"). */
export const checkListItem = (c: Check, name: string) => ({ id: c.id, label: name, kind: "check", ranLabel: checkedLabel(c.savedAt), title: checkedLabel(c.savedAt) });

/** When a slot frees, with its day (Dec 18): "today at 3:41 PM", "tomorrow at 11:03 AM". The limit is a rolling 24 hours, so
 *  it's never later than tomorrow. */
export function frees(at: number, now = Date.now()) {
  const time = new Date(at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  const day = (t: number) => new Date(t).toDateString();
  if (day(at) === day(now)) return `today at ${time}`;
  if (day(at) === day(now + 24 * 60 * 60 * 1000)) return `tomorrow at ${time}`;
  return `on ${new Date(at).toLocaleDateString("en-US", { weekday: "long" })} at ${time}`;
}
