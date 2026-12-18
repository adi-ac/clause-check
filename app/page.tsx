// The landing page (Dec 18; Adi's picks from /proto/landing, deleted, code in 52067ba;
// docs/decisions/2026-12-18-landing.md): the header, Adi's illustration, the heading and the line under it, the four
// saved runs as sample cards (4 in a row from 1280, 2×2 from 768, one column on phones), then the playbook, read-only, one
// card per rule. Every size and gap is a role (--landing-*, --sample-*).
import { PLAYBOOK_APPROVED } from "../lib/handoff.ts";
import { playbook, runDate, samples } from "../lib/samples.ts";
import { Illustration, LANDING_MAX, LANDING_WORDS, LandingHeader, PlaybookRule, SampleCard } from "./landing/landing.tsx";

export default function Home() {
  return (
    <div className="min-h-dvh bg-page type-ui text-ink">
      <LandingHeader />
      <main className={`${LANDING_MAX} pb-32`}>
        <div className="flex flex-col items-center pt-(--landing-top) text-center">
          <Illustration />
          <h1 className="mt-(--landing-illus-gap) max-w-[18ch] text-balance type-landing-heading text-doc-ink">{LANDING_WORDS.heading}</h1>
          <p className="mt-(--landing-lede-gap) max-w-[34rem] text-pretty type-landing-lede text-muted">{LANDING_WORDS.lede}</p>
        </div>

        <section aria-labelledby="samples" className="mt-(--landing-samples-gap)">
          <h2 id="samples" className="type-eyebrow text-faint">{LANDING_WORDS.samples}</h2>
          <ul className="mt-3 grid grid-cols-1 gap-(--sample-gap) md:grid-cols-2 xl:grid-cols-4">
            {samples.map((s) => (
              <li key={s.id}>
                <SampleCard s={{ ...s, ranLabel: runDate(s.run.ranAt) }} />
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="playbook" className="mx-auto mt-(--landing-playbook-gap) max-w-[720px]">
          <h2 id="playbook" className="type-heading-lg text-ink">{LANDING_WORDS.playbook}</h2>
          <p className="mt-1 text-muted">{LANDING_WORDS.playbookLine(playbook.rules.length, PLAYBOOK_APPROVED)}</p>
          <ul className="mt-6 space-y-3">
            {playbook.rules.map((r) => (
              <li key={r.id}>
                <PlaybookRule r={r} />
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
