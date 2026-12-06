import Link from "next/link";
import { runDate, samples } from "../lib/samples.ts";

export default function Home() {
  const [sample, ...publicRuns] = samples;
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <h1 className="text-2xl font-[650] tracking-[-0.015em]">ClauseCheck</h1>
      <p className="mt-2 max-w-prose text-[15px] text-muted">
        The first pass before counsel. Every playbook rule ends flagged, passed or not found, with the contract’s exact words.
      </p>

      <Link
        href={`/proto/review?run=${sample.id}`}
        className="mt-8 flex items-baseline justify-between rounded-lg border border-line bg-card px-4 py-3 hover:border-line-2"
      >
        <span className="font-semibold">{sample.label}</span>
        <span className="text-sm text-muted tabular-nums">Saved run · {runDate(sample.run.ranAt)}</span>
      </Link>

      <h2 className="mt-10 text-xs font-semibold uppercase tracking-wider text-faint">Public agreements</h2>
      <ul className="mt-2 divide-y divide-line rounded-lg border border-line bg-card">
        {publicRuns.map((s) => (
          <li key={s.id}>
            <Link href={`/proto/review?run=${s.id}`} className="flex items-baseline justify-between gap-4 px-4 py-3 hover:bg-paper">
              <span>{s.label}</span>
              <span className="shrink-0 text-sm text-muted tabular-nums">Run 1 · {runDate(s.run.ranAt)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
