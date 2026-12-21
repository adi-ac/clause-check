// The landing page (Dec 18; Adi's picks from /proto/landing, deleted, code in 52067ba, and /proto/landing3, deleted, code in 9ad2910;
// docs/decisions/2026-12-18-landing.md): the header, Adi's illustration, the heading and the line under it, the four
// saved runs as sample cards (4 in a row from 1280; from 768 to 1279 six in 3 columns, Greenhouse and Traceable the
// last two since Dec 20; one column of 4 on phones), each page's corner curled (/proto/curl, deleted, code in 5d0d5d8), then the playbook as
// "Contract Rules", read-only, one card per rule, two columns of five from 768. Every size and gap is a role (--landing-*, --sample-*).
import { playbook, runDate, samples } from "../lib/samples.ts";
import { Illustration, LANDING_MAX, LANDING_WORDS, LandingHeader, PlaybookRule, SampleCard, SectionTitle } from "./landing/landing.tsx";

export default function Home() {
  return (
    // From 768 the page scrolls in its own area, as the review does (SHELL and Margin's main): a viewport-tall column
    // whose only scroller holds the header, sticky at its top, and the page under it, so the document never scrolls and
    // nothing passes under Safari 26's translucent toolbar (Dec 21, Adi's iPad). Below 768 the document scrolls as
    // before. The scroller is a div marked data-landing-scroll (the page transition reads it), so the header stays the
    // banner and main the main landmark.
    <div className="min-h-dvh bg-page type-ui text-ink md:flex md:h-dvh md:min-h-[420px] md:flex-col">
      <div data-landing-scroll="" className="md:min-h-0 md:flex-1 md:overflow-y-auto md:overscroll-contain">
      <LandingHeader />
      <main className={`${LANDING_MAX} pb-32`}>
        {/* The gaps down to "Contract Rules" are --landing-* from 768 and their --landing-*-phone roles below it (Adi's
            picks, Dec 19, /proto/landing18). */}
        <div className="flex flex-col items-center pt-(--landing-top) text-center max-md:pt-(--landing-top-phone)">
          <Illustration />
          <h1 className="mt-(--landing-illus-gap) text-balance max-md:mt-(--landing-illus-gap-phone) type-landing-heading text-doc-ink">{LANDING_WORDS.heading}</h1>
          <p className="mt-(--landing-lede-gap) max-w-[34rem] max-md:mt-(--landing-lede-gap-phone) text-pretty type-landing-lede text-muted">{LANDING_WORDS.lede}</p>
        </div>

        {/* On a phone the preview's page, the box behind it and the hairlines between clauses take their phone roles,
            lighter in dark (Adi's picks, Dec 19, /proto/landing13; light the same as the roles they stand in for), and the
            page's shadow and the curl's flap keep their values from before /proto/landing20 (Dec 19), which changed them
            from 768 up. */}
        <section aria-labelledby="samples" className="mt-(--landing-samples-gap) max-md:mt-(--landing-samples-gap-phone) max-md:[--color-doc-bg:var(--color-sample-page-phone)] max-md:[--color-sample-ground:var(--color-sample-ground-phone)] max-md:[--color-note-divider:var(--color-sample-divider-phone)] max-md:[--drop-sample-page:var(--drop-sample-page-phone)] max-md:[--color-sample-flap:var(--color-sample-flap-phone)]">
          <h2 id="samples" className="sr-only">{LANDING_WORDS.samples}</h2>
          {/* One column of four on phones, 3 columns from 768 to 1279 (all six, 3 × 2: the samples marked tabletOnly,
              Greenhouse and Traceable, fill the second row), the four in a row from 1280. */}
          <ul className="grid grid-cols-1 gap-(--sample-gap) md:grid-cols-3 xl:grid-cols-4">
            {samples.map((s) => (
              <li key={s.id} className={s.tabletOnly ? "hidden md:block xl:hidden" : undefined}>
                <SampleCard s={{ ...s, ranLabel: runDate(s.run.ranAt) }} />
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="playbook" className="mt-(--landing-title-gap) max-md:mt-(--landing-title-gap-phone)">
          <SectionTitle id="playbook">{LANDING_WORDS.playbook}</SectionTitle>
          {/* One grid. From 768 two columns of five, reading down each (r1–r5, r6–r10), as wide as the samples, every rule
              as tall as the tallest (rows of 1fr in a grid of no set height); on phones one column in the same order, each
              rule as tall as its content (Adi, Dec 18). --playbook-gap across and down. */}
          <ul className="mt-(--landing-rules-gap) grid gap-(--playbook-gap) md:auto-rows-fr md:grid-flow-col md:grid-cols-2 md:[grid-template-rows:repeat(5,1fr)]">
            {playbook.rules.map((r) => (
              <li key={r.id}>
                <PlaybookRule r={r} />
              </li>
            ))}
          </ul>
        </section>
      </main>
      </div>
    </div>
  );
}
