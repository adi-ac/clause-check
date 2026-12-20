// The review screen, on saved runs: the Northwind sample and the three public agreements (?run=), and checks run from the
// app (?run=u-…, Dec 18), which live in the browser that ran them (check-review.tsx).
import { isCheckId } from "../../lib/checks.ts";
import { getSample, listTitle, playbook, runDate, samples } from "../../lib/samples.ts";
import { CheckReview } from "./check-review.tsx";
import ReviewScreen from "./review-screen.tsx";

export const metadata = { title: "Review · ClauseCheck" };

export default async function Page({ searchParams }: { searchParams: Promise<{ run?: string }> }) {
  const id = (await searchParams).run;
  const list = samples.map((x) => ({ id: x.id, label: x.label, kind: x.kind, ranLabel: runDate(x.run.ranAt), title: listTitle(x), tabletOnly: x.tabletOnly }));
  if (isCheckId(id)) return <CheckReview key={id} id={id!} samples={list} vendors={Object.fromEntries(samples.map((x) => [x.id, x.vendor]))} playbook={playbook} />;
  const s = getSample(id);
  return <ReviewScreen key={s.id} sample={{ ...s, ranLabel: runDate(s.run.ranAt) }} samples={list} playbook={playbook} />;
}
