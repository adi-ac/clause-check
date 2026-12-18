// The landing page (Dec 18; Adi's picks from /proto/landing, deleted, code in 52067ba, and /proto/landing3, deleted, code in 9ad2910;
// docs/decisions/2026-12-18-landing.md): the header, Adi's illustration, the heading and the line under it, the four
// saved runs as sample cards (4 in a row from 1280; from 768 to 1279 six in 3 columns, two of them placeholders; one
// column of 4 on phones), then the playbook, read-only, one card per rule, two columns of five from 768. Every size and gap is a role (--landing-*, --sample-*).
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
          {/* One column of four on phones, 3 columns from 768 (the four and two placeholders, 3 × 2), the four in a row
              from 1280. */}
          <ul className="mt-3 grid grid-cols-1 gap-(--sample-gap) md:grid-cols-3 xl:grid-cols-4">
            {samples.map((s) => (
              <li key={s.id}>
                <SampleCard s={{ ...s, ranLabel: runDate(s.run.ranAt) }} />
              </li>
            ))}
            {LANDING_WORDS.placeholders.map((p) => (
              <li key={p.name} className="hidden md:block xl:hidden">
                <SampleCard placeholder={p} />
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="playbook" className="mt-(--landing-playbook-gap)">
          <h2 id="playbook" className="type-heading-lg text-ink">{LANDING_WORDS.playbook}</h2>
          <p className="mt-1 text-muted">{LANDING_WORDS.playbookLine(playbook.rules.length, PLAYBOOK_APPROVED)}</p>
          {/* One grid, so every rule is as tall as the tallest (rows of 1fr in a grid of no set height). From 768 two
              columns of five, reading down each (r1–r5, r6–r10), as wide as the samples; on phones one column in the same
              order. --playbook-gap across and down. */}
          <ul className="mt-6 grid auto-rows-fr gap-(--playbook-gap) md:grid-flow-col md:grid-cols-2 md:[grid-template-rows:repeat(5,1fr)]">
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
