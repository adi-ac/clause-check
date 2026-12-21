// Prototype only (/proto/picker-width, Dec 21): the width of the tablet contract picker's menu on the reading page,
// 744 to 1279 wide, on the real review with the header's picker held open (picker-width.tsx). Unlisted and noindex.
// Never merged to main: delete app/proto/picker-width before the next merge of refine (its code stays in its commit).
import { listTitle, playbook, runDate, samples } from "../../../lib/samples.ts";
import { PickerWidth } from "./picker-width.tsx";

export const metadata = { title: "Picker width · ClauseCheck", robots: { index: false, follow: false } };
export const dynamic = "force-static";

export default function Page() {
  const list = samples.map((x) => ({ id: x.id, label: x.label, kind: x.kind, ranLabel: runDate(x.run.ranAt), title: listTitle(x), tabletOnly: x.tabletOnly }));
  const all = Object.fromEntries(samples.map((s) => [s.id, { ...s, ranLabel: runDate(s.run.ranAt) }]));
  return <PickerWidth all={all} samples={list} playbook={playbook} />;
}
