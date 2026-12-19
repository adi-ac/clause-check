// /run (Dec 18): a real check on one sample's saved contract, or a published agreement with no saved run yet (Dec 19), to see how long a check takes and what it costs
// (docs/decisions/2026-12-18-landing.md, B). Unlisted: linked from nowhere, not indexed.
import { checkable } from "../../lib/samples.ts";
import { RunCheck } from "./run-check.tsx";

export const metadata = { title: "Run a check · ClauseCheck", robots: { index: false, follow: false } };

export default function Page() {
  return <RunCheck samples={checkable.map((s) => ({ id: s.id, vendor: s.vendor, title: s.documents[0].title, clauses: s.documents.reduce((n, d) => n + d.clauses.length, 0) }))} />;
}
