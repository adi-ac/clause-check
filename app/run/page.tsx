// /run (Dec 18): a real check on one sample's saved contract, to see how long a check takes and what it costs
// (docs/decisions/2026-12-18-landing.md, B). Unlisted: linked from nowhere, not indexed.
import { samples } from "../../lib/samples.ts";
import { RunCheck } from "./run-check.tsx";

export const metadata = { title: "Run a check · ClauseCheck", robots: { index: false, follow: false } };

export default function Page() {
  return <RunCheck samples={samples.map((s) => ({ id: s.id, vendor: s.vendor, title: s.documents[0].title, parties: s.documents[0].parties ?? "", clauses: s.documents.reduce((n, d) => n + d.clauses.length, 0) }))} />;
}
