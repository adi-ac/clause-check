// The landing page's pieces (Dec 18; Adi's picks from /proto/landing, deleted, code in 52067ba;
// docs/decisions/2026-12-18-landing.md). Server components: nothing here needs the browser but the theme switch.
//   - LandingHeader: the review's lockup and theme switch.
//   - Illustration: Adi's drawing, inline, still.
//   - SampleCard: a sample as a portrait card, its first page drawn by ContractDocument at a small scale, its top-right
//     corner curled (Adi's pick from /proto/curl, deleted; code in 5d0d5d8).
//   - PlaybookRule: one playbook rule, read-only, in the open note box's label-and-value rows.
import type { ReactNode } from "react";
import type { PlaybookRule as Rule } from "../../lib/pipeline/types.ts";
import { ContractDocument } from "../review/contract-document.tsx";
import { Lockup, type SampleProps } from "../review/shared.tsx";
import { listTitle } from "../../lib/samples.ts";
import { ThemeSwitch } from "../review/theme-switch.tsx";
import { ILLUSTRATION_SVG } from "./illustration.ts";

export const LANDING_WORDS = {
  heading: "Contract reviews without the legalese",
  lede: "ClauseCheck reads a SaaS vendor contract against ten common rules, flags where it falls short, and turns your decisions into a short brief for counsel. Select one of the sample contracts below to see how it measures up and decide what happens next.",
  /** The samples' section name, for screen readers only (the overline above the cards is gone, Dec 18). */
  samples: "Sample contracts",
  playbook: "Contract Rules",
  /** A card's company where it isn't the sample's vendor (Dec 20): Northwind's reads "Northwind", not "Northwind Cloud".
   *  The landing page only; the review, the brief and /run keep the vendor. */
  cardNames: { northwind: "Northwind" } as Record<string, string>,
  /** The rule card's labels. The subject is "Clause" (Adi's pick, Dec 18, /proto/landing9; was "Subjects"; each rule has
   *  one), and the standard fix is "Counter", the review box's word for it (Adi, Dec 18). */
  rows: { rule: "Rule", subjects: "Clause", fix: "Counter" },
};

/** The page's width: the cards' row (4 × the card and 3 gaps from 1280) and the header over it. Its sides are 24px from
 *  768 up; on a phone they're Queue's page padding (queue.tsx's main and its header: 12px, or the safe area where it's
 *  wider; Adi, Dec 18), so the landing page and the review line up. */
export const LANDING_MAX = "mx-auto max-w-[1168px] md:px-6 max-md:pl-[max(0.75rem,env(safe-area-inset-left))] max-md:pr-[max(0.75rem,env(safe-area-inset-right))]";

export function LandingHeader() {
  return (
    <header className="app-bar sticky top-0 z-30 pt-(--header-pad-top)">
      <div className={`${LANDING_MAX} flex h-(--header-h) items-center justify-between`}>
        <Lockup />
        <ThemeSwitch />
      </div>
    </header>
  );
}

/** Adi's illustration, inline so its --color-brand and --color-page follow the theme, still (its animation rules are
 *  dropped from the string). Decorative. */
export function Illustration() {
  return <div className="w-(--landing-illus-w) max-w-full [&>svg]:block [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: ILLUSTRATION_SVG }} />;
}

/** A sample as a card: the preview, its own height at every width (on a phone --sample-preview-phone, 200px; from 768
 *  to 1279 --sample-preview-md, 222px, Dec 20; from 1280 --sample-preview-xl, 264px, Dec 19), over the text box. The
 *  preview box (sample-ground) holds the contract's first page as a page with Soft's shadow, drawn by ContractDocument
 *  at --sample-zoom (0.3 from 1280; from 768 to 1279 --sample-zoom-md, 0.32; on a phone --sample-zoom-phone,
 *  0.4, and the page's title --sample-title-phone on screen, 9.8px, set on its own; its headings
 *  --sample-head-weight-phone, 510, and § numbers --sample-ref-weight-phone, 460), so it's real text, cut off at the box's
 *  bottom, its top-right corner curled (PageCurl); then the company and the contract's title, one line each (a longer title ends in an
 *  ellipsis; the link's name keeps it whole), --sample-text-pad (16px) on every side, so the text box is the same height
 *  at every width and the preview takes the rest of the card. The page is as wide as the box less its inset: its width
 *  is the box's (a container) divided by the zoom, which zoom multiplies back.
 *  The link is the company and the title, stretched over the whole card (its ::after), not wrapped round it: the
 *  preview can hold links of its own (an address in the contract), and a link can't sit inside another. The preview is
 *  hidden from screen readers and inert, so its links take no focus or clicks. On hover the page and its curl rise 6px
 *  inside the preview (Dec 21); the card's edge and the line above the text stay card-edge. (The two placeholder cards that filled
 *  the tablet's 3 × 2 are gone since Dec 20: Greenhouse and Traceable took their places.) */
export function SampleCard({ s }: { s: SampleProps }) {
  const title = listTitle(s); // Trelica's drops "(version 2.0.0)" (Dec 18), as in the contract lists
  return (
    <div className="group relative flex flex-col overflow-hidden rounded-note border border-card-edge bg-surface has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-focus">
      <div aria-hidden inert className="@container relative min-h-0 overflow-hidden bg-sample-ground pt-(--sample-inset) flex-none max-md:h-(--sample-preview-phone) max-md:[--sample-zoom:var(--sample-zoom-phone)] md:max-xl:h-(--sample-preview-md) md:max-xl:[--sample-zoom:var(--sample-zoom-md)] xl:h-(--sample-preview-xl)">
        {/* On hover the page rises: this wrapper (its drop shadow and the page) and the curl slide up --sample-rise (6px)
            over --motion-sample-rise (250ms) on --ease-menu-in, and back on the same, inside the box's overflow-hidden;
            hover only (group-hover sits under @media (hover: hover)), nothing moves under Reduce motion. The wrapper
            moves, not the page, so the touch path's transform: scale on the page is untouched (Adi's pick, Dec 21,
            /proto/hover, Page rises; the card's edge no longer changes on hover). */}
        {/* The page's shadow is a filter on this wrapper, so it follows the cut corner. The page is drawn at
            --sample-zoom with CSS zoom; on a touch screen from 768 up (an iPad, at every width) it's drawn at full
            size and scaled with a transform from its top left instead (Dec 20): iPad Safari drew the zoomed page at
            full size, its text unscaled, which Playwright's WebKit doesn't reproduce. The page's width and cut corner
            are the same either way; desktop (a fine pointer) and phones keep zoom. */}
        <div className="mx-auto h-full w-[calc(100cqw_-_2*var(--sample-inset))] [filter:var(--drop-sample-page)] transition-transform duration-(--motion-sample-rise) ease-(--ease-menu-in) motion-safe:group-hover:-translate-y-(--sample-rise)">
          <div className="mx-auto min-h-[300%] w-[calc((100cqw_-_2*var(--sample-inset))/var(--sample-zoom))] bg-doc-bg px-12 [clip-path:polygon(0_0,calc(100%_-_var(--sample-curl-cut)/var(--sample-zoom))_0,100%_calc(var(--sample-curl-cut)/var(--sample-zoom)),100%_100%,0_100%)] [zoom:var(--sample-zoom)] md:pointer-coarse:[zoom:1] md:pointer-coarse:origin-top-left md:pointer-coarse:[transform:scale(var(--sample-zoom))] [--color-hairline:var(--color-note-divider)] max-md:[--title-size:calc(var(--sample-title-phone)/var(--sample-zoom))] max-md:[--clause-head-weight:var(--sample-head-weight-phone)] max-md:[--ref-weight:var(--sample-ref-weight-phone)]">
            <ContractDocument sample={s} />
          </div>
        </div>
        <PageCurl />
      </div>
      <a href={`/review?run=${s.id}`} data-opens-review="" data-company={LANDING_WORDS.cardNames[s.id] ?? s.vendor} className="flex flex-col border-t border-card-edge p-(--sample-text-pad) outline-none after:absolute after:inset-0">
        <span className="truncate font-sample-company text-ink">{LANDING_WORDS.cardNames[s.id] ?? s.vendor}</span>
        <span className="mt-0.5 truncate text-muted">{title}</span>
      </a>
    </div>
  );
}

/** The curled corner over the page's top-right corner (the page is cut along the fold above): the flap, the corner
 *  folded flat over the page, back up, in --color-sample-flap, over its shadow. Its box is --sample-curl-cut square, its
 *  top-right corner on the page's. Decorative, in the preview, which is hidden from screen readers. */
function PageCurl() {
  return (
    <div className="pointer-events-none absolute top-(--sample-inset) right-(--sample-inset) size-(--sample-curl-cut) transition-transform duration-(--motion-sample-rise) ease-(--ease-menu-in) motion-safe:group-hover:-translate-y-(--sample-rise)">
      <div className="absolute inset-0 translate-x-(--sample-curl-shadow-x) translate-y-(--sample-curl-shadow-y) blur-(--sample-curl-shadow-blur)">
        <div className="absolute inset-0 bg-sample-curl-shadow [clip-path:var(--sample-curl-flap)]" />
      </div>
      <div className="absolute inset-0 bg-sample-flap [clip-path:var(--sample-curl-flap)]" />
    </div>
  );
}

/** A section's title on the landing page ("Contract Rules"): type-landing-section in doc-ink, centred, with a 1px line
 *  in note-divider on each side from the section's edge to --landing-section-rule-gap from the title (Adi's pick, Dec 18,
 *  /proto/landing6). The lines are decorative. */
export function SectionTitle({ id, children }: { id: string; children: ReactNode }) {
  const line = <span aria-hidden className="h-px min-w-0 flex-1 bg-note-divider" />;
  return (
    <div className="flex items-center gap-(--landing-section-rule-gap)">
      {line}
      <h2 id={id} className="shrink-0 text-center type-landing-section text-doc-ink">{children}</h2>
      {line}
    </div>
  );
}

/** One playbook rule, read-only, as an open note looks: its title (Drummond 600) and tag, a divider, then Rule, Clause
 *  (its subject) and Counter (the standard fix) in the box's label-and-value rows, every value as plain text with no quotation marks
 *  (Adi, Dec 18). Nothing on it can be pressed. It fills its grid cell (h-full), so from 768 up, where the landing page's
 *  grid has rows of 1fr, every rule is as tall as the tallest; on a phone each hugs its content (Adi, Dec 18). */
export function PlaybookRule({ r }: { r: Rule }) {
  const rows: [string, string][] = [
    [LANDING_WORDS.rows.rule, r.text],
    [LANDING_WORDS.rows.subjects, r.subjects.join(", ")],
    [LANDING_WORDS.rows.fix, r.standardFix || "None"],
  ];
  return (
    <article className="h-full rounded-note border border-card-edge bg-surface p-3.5 pb-(--note-pad-end) [--color-line:var(--color-note-divider)]">
      <header className="flex items-baseline justify-between gap-3">
        <h3 className="type-box-title text-ink">{r.title}</h3>
        <span className="shrink-0 type-eyebrow text-faint">{r.tag}</span>
      </header>
      <dl className="mt-3 border-t border-line pt-(--box-pad-below)">
        {rows.map(([label, value]) => (
          <div key={label} className="grid grid-cols-[92px_minmax(0,1fr)] gap-x-3 border-t border-line pt-(--box-pad-below) pb-(--box-pad-above) divider-from-value [--value-at:var(--box-value-at-note)] first:border-t-0 first:pt-0 last:pb-0">
            <dt className="pt-[3px] type-eyebrow text-faint">{label}</dt>
            <dd className="min-w-0 text-pretty leading-(--box-leading) text-ink">{value}</dd>
          </div>
        ))}
      </dl>
    </article>
  );
}
