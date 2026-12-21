// Prototype only (/proto/touch-size, Dec 21): the review's touch controls drawn at their mouse sizes, 744 wide and up, on
// the real review (touch-size.tsx). Unlisted and noindex. Never merged to main: delete app/proto/touch-size before the
// next merge of refine (its code stays in its commit).
import { listTitle, playbook, runDate, samples } from "../../../lib/samples.ts";
import { TouchSize } from "./touch-size.tsx";

export const metadata = { title: "Touch sizes · ClauseCheck", robots: { index: false, follow: false } };
export const dynamic = "force-static";

export default function Page() {
  const list = samples.map((x) => ({ id: x.id, label: x.label, kind: x.kind, ranLabel: runDate(x.run.ranAt), title: listTitle(x), tabletOnly: x.tabletOnly }));
  const all = Object.fromEntries(samples.map((s) => [s.id, { ...s, ranLabel: runDate(s.run.ranAt) }]));
  return <TouchSize all={all} samples={list} playbook={playbook} />;
}
