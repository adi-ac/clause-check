// Prototype only (/proto/share/frame, Dec 20): the page /proto/share holds in its frame (share-frame.tsx), Margin on
// Northwind reworked for the social share image. Static, like the other /proto pages: it reads its settings (?c=) in the
// browser. Never merged to main: delete app/proto/share before the next merge of refine.
import { getSample, listTitle, playbook, runDate, samples } from "../../../../lib/samples.ts";
import { ShareFrame } from "../share-frame.tsx";

export const metadata = { title: "Review · ClauseCheck", robots: { index: false, follow: false } };
export const dynamic = "force-static";

export default function Page() {
  const s = getSample("northwind");
  const list = samples.map((x) => ({ id: x.id, label: x.label, kind: x.kind, ranLabel: runDate(x.run.ranAt), title: listTitle(x), tabletOnly: x.tabletOnly }));
  return <ShareFrame sample={{ ...s, ranLabel: runDate(s.run.ranAt) }} samples={list} playbook={playbook} />;
}
