// Prototype only (/proto/sidebar, Dec 21): the reading page's contract sidebar from 1280 up, its hover and the switch
// between contracts, on the real review screen (sidebar-proto.tsx). Unlisted and noindex. Never merged to main: delete
// app/proto/sidebar before the next merge of refine (its code stays in its commit).
import { listTitle, playbook, runDate, samples } from "../../../lib/samples.ts";
import { SidebarProto } from "./sidebar-proto.tsx";

export const metadata = { title: "Sidebar · ClauseCheck", robots: { index: false, follow: false } };
export const dynamic = "force-static";

export default function Page() {
  const list = samples.map((x) => ({ id: x.id, label: x.label, kind: x.kind, ranLabel: runDate(x.run.ranAt), title: listTitle(x), tabletOnly: x.tabletOnly }));
  const all = Object.fromEntries(samples.map((s) => [s.id, { ...s, ranLabel: runDate(s.run.ranAt) }]));
  return <SidebarProto all={all} samples={list} playbook={playbook} />;
}
