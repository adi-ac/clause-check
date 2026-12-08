// The review screen, on saved runs: the Northwind sample and the three public agreements (?run=).
import { getSample, playbook, runDate, samples } from "../../lib/samples.ts";
import ReviewScreen from "./review-screen.tsx";

export const metadata = { title: "Review · ClauseCheck" };

export default async function Page({ searchParams }: { searchParams: Promise<{ run?: string }> }) {
  const s = getSample((await searchParams).run);
  return (
    <ReviewScreen
      key={s.id}
      sample={{ ...s, ranLabel: runDate(s.run.ranAt) }}
      samples={samples.map((x) => ({ id: x.id, label: x.label, kind: x.kind, ranLabel: runDate(x.run.ranAt), title: x.documents[0].title }))}
      playbook={playbook}
    />
  );
}
