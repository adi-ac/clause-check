// The landing page's pieces (Dec 18; Adi's picks from /proto/landing, deleted, code in 52067ba;
// docs/decisions/2026-12-18-landing.md). Server components: nothing here needs the browser but the theme switch.
//   - LandingHeader: the review's lockup and theme switch.
//   - Illustration: Adi's drawing, inline, still.
//   - SampleCard: a sample as a portrait card, its first page drawn by ContractDocument at a small scale.
//   - PlaybookRule: one playbook rule, read-only, in the open note box's label-and-value rows.
import type { PlaybookRule as Rule } from "../../lib/pipeline/types.ts";
import { ContractDocument } from "../review/contract-document.tsx";
import { Lockup, type SampleProps } from "../review/shared.tsx";
import { ThemeSwitch } from "../review/theme-switch.tsx";
import { ILLUSTRATION_SVG } from "./illustration.ts";

export const LANDING_WORDS = {
  heading: "Your playbook, clause by clause.",
  lede: "Open one of the contracts below. Each playbook rule has a verdict, the contract’s exact words, and a suggested decision you can change.",
  samples: "Sample contracts",
  playbook: "The playbook",
  playbookLine: (n: number, approved: string) => `${n} rules, approved ${approved}. Read-only.`,
  rows: { rule: "Rule", subjects: "Subjects", fix: "Standard fix" },
};

/** The page's width: the cards' row (4 × the card and 3 gaps from 1280) and the header over it. */
export const LANDING_MAX = "mx-auto max-w-[1168px] px-6";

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

/** A sample as a portrait card (3:4): the preview box (the inset ground, the top --sample-preview) holding the contract's
 *  first page as a page with a soft shadow, drawn by ContractDocument at --sample-zoom with CSS zoom, so it's real text,
 *  cut off at the box's bottom; then the company and the run's date. The page is as wide as the box less its inset:
 *  its width is the box's (a container) divided by the zoom, which zoom multiplies back.
 *  The link is the company and the date, stretched over the whole card (its ::after), not wrapped round it: the preview
 *  can hold links of its own (an address in the contract), and a link can't sit inside another. The preview is hidden
 *  from screen readers and inert, so its links take no focus or clicks. */
export function SampleCard({ s }: { s: SampleProps }) {
  return (
    <div className="relative flex aspect-(--sample-ratio) flex-col overflow-hidden rounded-note border border-card-edge bg-surface transition-[border-color] duration-150 ease-out hover:border-line-2 has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-focus">
      <div aria-hidden inert className="@container h-(--sample-preview) shrink-0 overflow-hidden bg-inset pt-(--sample-inset)">
        <div className="mx-auto min-h-[300%] w-[calc((100cqw_-_2*var(--sample-inset))/var(--sample-zoom))] bg-doc-bg px-12 shadow-card [zoom:var(--sample-zoom)] [--color-hairline:var(--color-note-divider)]">
          <ContractDocument sample={s} />
        </div>
      </div>
      <a href={`/review?run=${s.id}`} className="flex flex-1 flex-col justify-center border-t border-card-edge px-4 py-3 outline-none after:absolute after:inset-0">
        <span className="font-semibold text-ink">{s.vendor}</span>
        <span className="mt-0.5 text-muted tabular-nums">{s.ranLabel}</span>
      </a>
    </div>
  );
}

/** One playbook rule, read-only, as an open note looks: its title (Drummond 600) and tag, a divider, then Rule, Subjects
 *  and Standard fix in the box's label-and-value rows. Nothing on it can be pressed. */
export function PlaybookRule({ r }: { r: Rule }) {
  const rows: [string, string][] = [
    [LANDING_WORDS.rows.rule, r.text],
    [LANDING_WORDS.rows.subjects, r.subjects.join(", ")],
    [LANDING_WORDS.rows.fix, r.standardFix ? `“${r.standardFix}”` : "None"],
  ];
  return (
    <article className="rounded-note border border-card-edge bg-surface p-3.5 pb-(--note-pad-end) [--color-line:var(--color-note-divider)]">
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
