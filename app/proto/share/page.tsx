// Prototype only (/proto/share, Dec 20): a desktop screenshot for ClauseCheck's social share image. Margin on
// Northwind, reworked so a whole open note shows above the fold, in a frame of exactly 1440 × 900, 1200 × 630 (the share
// image's size) or the window, with a Tune card. ?s= holds the settings (read in the browser), ?tune=0 starts with the
// card closed. Never merged to main: delete app/proto/share before the next merge of refine (its code stays in its
// commit).
import { getSample } from "../../../lib/samples.ts";
import { ShareProto, type RuleOption } from "./share-proto.tsx";

export const metadata = { title: "Share image · ClauseCheck", robots: { index: false, follow: false } };
export const dynamic = "force-static";

export default function Page() {
  const s = getSample("northwind");
  // Every flagged and passed rule, by rule number (a not-found rule has no clause to move up).
  const rules: RuleOption[] = s.run.results
    .filter((r) => r.state !== "not_found")
    .sort((a, b) => Number(a.ruleId.slice(1)) - Number(b.ruleId.slice(1)))
    .map((r) => {
      const q = r.quotes.find((x) => x.role === "primary") ?? r.quotes[0];
      return { id: r.ruleId, title: r.ruleTitle, state: r.state === "flagged" ? "Flagged" : "Passed", clause: q ? (/^\d/.test(q.clauseId) ? `§${q.clauseId}` : q.clauseId) : "", suggested: r.suggestedRoute };
    });
  return <ShareProto rules={rules} />;
}
