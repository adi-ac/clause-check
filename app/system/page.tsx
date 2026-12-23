// /system: ClauseCheck's design system, generated from the code that defines it. Every color role, pair, type role,
// spacing and size variable, shadow, radius, icon, class string and fixed word on this page is read from
// app/globals.css, lib/color/roles.ts and the review screen's components at build time (lib/system/source.ts), and
// every component is the real one (live.tsx), so the page can't drift from the app. DESIGN.md at the repo root is the
// same system for an agent. Not indexed, and linked from nowhere yet (Adi decides).

import { listTitle, playbook, runDate, samples } from "../../lib/samples.ts";
import {
  ariaLabels, classAfter, classConst, colorSystem, iconDocs, motionSystem, overrides, pipelineLabels, statesOf,
  surfaceSystem, typeSystem, utilityUses, COLOR_JOBS, type PairRow,
} from "../../lib/system/source.ts";
import { ColorViews } from "./color-views.tsx";
import { BAR_PATHS, COPY_PATH, DEPENDS_DOT, DEPENDS_DOT_600, DEPENDS_RING, DEPENDS_RING_600, INFO_PATH, BALLOT_PATH, BALLOT_PATH_600, MS_VIEWBOX, PICKER_PATHS, STATE_PATHS, STATE_PATHS_600, SWITCH_PATHS } from "../review/icons.ts";
import {
  BoxDemo, ChevronDemo, CitedDemo, CopyTipDemo, DecisionWords, DocDemo, FixedWords, Frame, HandoffDemo, LayoutStrings, LinkDemo, NotesDemo, PickerDemo,
  QuoteChecks, StatesDemo, SystemHeader,
} from "./live.tsx";
import { Lockup } from "../review/shared.tsx";
import { ThemeSwitch } from "../review/theme-switch.tsx";
import { PlaybookRule, SampleCard } from "../landing/landing.tsx";
import { LoadingScreen } from "../transition/loading-screen.tsx";

export const metadata = {
  title: "Design System · ClauseCheck",
  description: "ClauseCheck's design system, generated from the app's code.",
  robots: { index: false, follow: false },
};
export const dynamic = "force-static";

// ---------- Small pieces ----------

/** The page's two kinds of body text, in its own roles (app/globals.css; Adi's picks, Dec 12): a section's lede
 *  16px at 1.6, a subsection's text (also in color-views.tsx) 15px at 1.6. The app's --ui-size and --box-leading stay. */
const LEDE = "text-(length:--lede-size) leading-(--system-lede-leading)";
const SUB_BODY = "text-(length:--system-body-size) leading-(--system-body-leading)";

const NAV = [
  { id: "principles", label: "Principles" },
  { id: "foundations", label: "Foundations", sub: [["type", "Type"], ["color", "Color"], ["spacing", "Spacing and sizes"], ["radii", "Radii"], ["elevation", "Elevation and edges"], ["icons", "Icons"], ["layout", "Layout"], ["motion", "Motion"]] },
  { id: "components", label: "Components" },
  { id: "patterns", label: "Patterns" },
  { id: "content", label: "Content" },
  { id: "accessibility", label: "Accessibility" },
] as const;

function Section({ id, title, lede, children }: { id: string; title: string; lede?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 border-t border-hairline pt-12 pb-16 first:border-t-0 first:pt-4">
      <h2 className="type-title text-doc-ink">{title}</h2>
      {lede && <p className={`mt-3 ${LEDE} text-ink-2`}>{lede}</p>}
      <div className="mt-8 space-y-12">{children}</div>
    </section>
  );
}

function Sub({ id, title, children, note }: { id?: string; title: string; note?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div id={id} className="scroll-mt-24">
      <h3 className="type-box-title-lg text-doc-ink">{title}</h3>
      {note && <div className={`mt-2 space-y-2 ${SUB_BODY} text-ink-2`}>{note}</div>}
      <div className="mt-5 space-y-5">{children}</div>
    </div>
  );
}

const Code = ({ children }: { children: React.ReactNode }) => <code className="h-fit w-fit self-start justify-self-start rounded-[4px] bg-sunken px-1 py-px font-mono text-[12.5px] text-ink">{children}</code>;

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <div className="type-eyebrow text-faint">{children}</div>;
}

/** A class string's states as the code writes them. */
function States({ cls, file }: { cls: string; file: string }) {
  const g = statesOf(cls);
  return (
    <div className="rounded-note border border-card-edge bg-surface">
      <div className="flex items-baseline justify-between gap-3 border-b border-line px-4 py-2">
        <Eyebrow>States, from the code</Eyebrow>
        <span className="type-small text-muted">{file}</span>
      </div>
      <dl className="divide-y divide-line">
        {Object.entries(g).map(([k, v]) => (
          <div key={k} className="grid grid-cols-[132px_minmax(0,1fr)] gap-3 px-4 py-2">
            <dt className="font-medium text-ink">{k}</dt>
            <dd className="flex flex-wrap gap-1">{v.map((t) => <Code key={t}>{t}</Code>)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** A specimen drawn twice, in the light and the dark scope (.ds-light, .ds-dark), whatever the page's theme. */
function Both({ children, pad = true }: { children: React.ReactNode; pad?: boolean }) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {(["light", "dark"] as const).map((t) => (
        <div key={t} className={`ds-${t} min-w-0 rounded-note border border-card-edge bg-page text-ink ${pad ? "p-5" : "pt-4"}`}>
          <div className={`mb-3 type-eyebrow text-faint ${pad ? "" : "px-4"}`}>{t === "light" ? "Light" : "Dark"}</div>
          {children}
        </div>
      ))}
    </div>
  );
}

function Contrast({ x, choice }: { x: PairRow["light"]; choice: boolean }) {
  return (
    <span className={`tabular-nums ${x.pass ? "text-ink-2" : "text-error"}`}>
      Lc {Math.abs(x.lc).toFixed(1)} · {x.ratio.toFixed(2)}:1{choice && x.choice ? " · Adi's choice" : ""}{!x.pass ? " · fails" : ""}
    </span>
  );
}

function Icon({ d, size = 20, className = "" }: { d: string; size?: number; className?: string }) {
  return (
    <svg aria-hidden viewBox={MS_VIEWBOX} fill="currentColor" width={size} height={size} className={className}>
      <path d={d} />
    </svg>
  );
}

// ---------- The page ----------

export default function SystemPage() {
  const color = colorSystem();
  const type = typeSystem();
  const ov = overrides();
  const surf = surfaceSystem();
  const motion = motionSystem();
  const s = samples[0];
  const data = {
    sample: { ...s, ranLabel: runDate(s.run.ranAt) },
    samples: samples.map((x) => ({ id: x.id, label: x.label, kind: x.kind, ranLabel: runDate(x.run.ranAt), title: listTitle(x), tabletOnly: x.tabletOnly })),
    playbook,
  };
  const vars = classifyVars(type.vars);
  const icons = iconDocs();
  const typeRoles = type.utilities.filter((u) => u.name.startsWith("type-"));
  const otherUtils = type.utilities.filter((u) => !u.name.startsWith("type-"));
  // One row per theme a pair is Adi's choice in ("both" gives two).
  const choices = color.pairs.flatMap((p) => (["light", "dark"] as const).filter((t) => (p.choiceTheme === t || p.choiceTheme === "both") && p[t].choice).map((t) => ({ ...p, theme: t })));

  return (
    <div className="flex min-h-dvh flex-col type-ui">
      <style>{color.scopedCss}</style>
      <SystemHeader />
      <div className="mx-auto grid w-full max-w-[1240px] gap-10 px-6 lg:grid-cols-[200px_minmax(0,1fr)]">
        {/* The contents list's first line has its cap height on the title's (Dec 12): the nav starts where main does
            (sticky under the 60px header, so it never moves) with main's 40px above the title; in one grid cell an
            invisible copy of the title and the list share a first baseline; then the list moves up by the title's
            cap height less its own (1cap in each font), so the two cap tops meet whatever the fonts' metrics. */}
        <nav aria-label="Sections" className="sticky top-[calc(var(--header-pad-top)+var(--header-h))] hidden self-start pt-10 pb-6 lg:block">
          <div className="grid items-baseline">
            <span aria-hidden className="invisible col-start-1 row-start-1 type-title">Design System</span>
            <div className="relative col-start-1 row-start-1 top-[-1cap] type-title">
          <ul className="relative top-[1cap] space-y-1 tracking-normal type-ui">
            {NAV.map((n) => (
              <li key={n.id}>
                <a href={`#${n.id}`} className="block py-1 font-medium text-ink hover:text-ink-2">{n.label}</a>
                {"sub" in n && (
                  <ul className="mb-2 ml-3 space-y-0.5 border-l border-line pl-3">
                    {n.sub.map(([id, label]) => (
                      <li key={id}><a href={`#${id}`} className="block py-0.5 text-muted hover:text-ink">{label}</a></li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
            </div>
          </div>
        </nav>

        <main className="min-w-0 pb-24">
          <div className="pt-10 pb-8">
            <h1 className="type-title text-doc-ink">Design System</h1>
            <p className={`mt-4 ${LEDE} text-ink-2`}>
              Every value on this page is read from the code at build time: the color roles and their pairs from <Code>app/globals.css</Code> and <Code>lib/color/roles.ts</Code>, the type, spacing and size variables, the class strings and the words from the review screen&apos;s components. Every component is the real one, with a saved run. Change the code and this page changes with it. For an agent, the same system is <Code>DESIGN.md</Code> at the repo root.
            </p>
          </div>

          <Section id="principles" title="Principles" lede="The few rules the app follows everywhere. Each is in the code and in a decision record.">
            <ol className="grid gap-4 md:grid-cols-2">
              {PRINCIPLES.map((p, i) => (
                <li key={p.title} className="rounded-note border border-card-edge bg-surface p-5">
                  <div className="type-eyebrow text-faint">{String(i + 1).padStart(2, "0")}</div>
                  <h3 className="mt-2 type-box-title text-doc-ink">{p.title}</h3>
                  <p className="mt-2 leading-(--box-leading) text-ink">{p.rule}</p>
                  <p className="mt-2 leading-(--box-leading) text-ink-2"><span className="font-semibold">Why.</span> {p.why}</p>
                  <p className="mt-3 type-small text-muted">{p.source}</p>
                </li>
              ))}
            </ol>
          </Section>

          <Section id="foundations" title="Foundations" lede="Roles, not literals: a component names a role (bg-surface, type-clause, --clause-above) and the role holds the value, in both themes.">
            <Sub
              id="type"
              title="Type"
              note={
                <>
                  <p>Two families from Adi&apos;s Adobe Fonts web kit, loaded in <Code>app/layout.tsx</Code>. <span className="font-semibold">Drummond Variable carries the contract&apos;s words</span>: body, headings, § numbers, the title, and the rule titles in the boxes. <span className="font-semibold">Acumin Variable carries everything ClauseCheck says</span>: the box, buttons, labels, header. Whose words are whose shows without color or boxes. <Code>font-synthesis</Code> is off, so a missing weight or italic shows instead of being faked.</p>
                  <p>Every text takes one role. Set the role in markup; change its value in the variables. Never a one-off size.</p>
                </>
              }
            >
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-note border border-card-edge bg-surface p-5">
                  <Eyebrow>Drummond Variable · the contract</Eyebrow>
                  <p className="mt-3 type-title text-doc-ink">Master Subscription Agreement</p>
                  <p className="mt-3 type-clause text-doc-text">Thereafter, this Agreement shall automatically renew for successive twenty-four (24) month periods.</p>
                  <p className="mt-2"><span className="type-ref text-doc-faint">§3.2</span> <span className="type-clause-head text-doc-ink">Renewal</span></p>
                </div>
                <div className="rounded-note border border-card-edge bg-surface p-5">
                  <Eyebrow>Acumin Variable · the tool</Eyebrow>
                  <p className="mt-3 text-[22px] font-semibold leading-tight text-ink">Send to counsel</p>
                  <p className="mt-3 leading-(--box-leading) text-ink">The contract renews automatically for 24-month periods. 400 for text, 500 for names, 600 for labels and actions.</p>
                  <p className="mt-2 type-eyebrow text-faint">Finding · Rule · Impact</p>
                </div>
              </div>
              <div className="divide-y divide-line rounded-note border border-card-edge bg-surface">
                {typeRoles.map((u) => {
                  const style = Object.fromEntries(u.props.map((p) => [camel(p.prop), p.resolved])) as React.CSSProperties;
                  const uses = utilityUses(u.name);
                  return (
                    <div key={u.name} className="grid gap-3 px-4 py-4 md:grid-cols-[220px_minmax(0,1fr)]">
                      <div>
                        <Code>{u.name}</Code>
                        <p className="mt-2 type-small leading-snug text-muted">{u.note}</p>
                        <p className="mt-1 type-small text-muted">{uses.length ? `Used in ${uses.map(short).join(", ")}` : "Set by no component today"}</p>
                      </div>
                      <div className="min-w-0">
                        {/* One line, cut with an ellipsis (truncate: overflow hidden), so the box must hold the glyphs: a role's tight
                            leading (the title's 1.1) leaves Drummond's descenders and italic overhangs outside its line box,
                            where overflow hidden cut them. Padding in the role's own em gives them room; the negative side
                            margins keep the text on the column's edge. */}
                        <p className="-mx-[0.15em] truncate px-[0.15em] pt-[0.1em] pb-[0.25em] text-ink" style={style}>{SPECIMEN[u.name] ?? "The quick brown fox"}</p>
                        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 type-small text-muted">
                          {u.props.map((p) => <span key={p.prop}>{p.prop.replace("font-", "")}: {p.resolved.split(",")[0].replace(/"/g, "")}</span>)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
              <VarTable title="Type variables" rows={vars.type} />
            </Sub>

            <Sub
              id="color"
              title="Color"
              note={
                <>
                  <p>{color.roles.length} roles, each with a light and a dark value (the dark block and its <Code>prefers-color-scheme</Code> copy {color.mismatch.length ? "differ: fix them" : "agree"}; {color.missing.length ? `${color.missing.length} roles have no dark value` : "every role has a dark value"}). Values are plain <Code>oklch()</Code>. The contract&apos;s words are a warm brown-black (hue 55); the tool&apos;s are near-neutral graphite (hue 80). Dark is neutral gray with no tint, lighter for elevation instead of shadows.</p>
                  <p>Contrast is the color report&apos;s: |Lc| {color.targets.ui.lc} and {color.targets.ui.ratio}:1 for text, |Lc| {color.targets.nontext.lc} and {color.targets.nontext.ratio}:1 for icons, rings and bars. &ldquo;Adi&apos;s choice&rdquo; marks a pair he kept under its target in that theme; text keeps its ratio either way.</p>
                </>
              }
            >
              <ColorViews roles={color.roles} pairs={color.pairs} decorative={color.decorative} jobs={COLOR_JOBS.map(({ id, title, purpose }) => ({ id, title, purpose }))} />
            </Sub>

            <Sub id="spacing" title="Spacing and sizes" note={<p>On a 4px scale where a value was picked by eye on the 4px grid; the odd values (6.9, 34.3, 19.55…) are measured from Adi&apos;s picks and scaled lockups. One body line is 30.1px (17.5 × 1.72). Space does the work dividers did: a run&apos;s clauses are 24px apart with no line, the parties line 40px above the first clause with no line.</p>}>
              <VarTable title="Spacing" rows={vars.spacing} />
              <VarTable title="Sizes" rows={vars.sizes} />
              <div className="rounded-note border border-card-edge bg-surface p-4">
                <Eyebrow>Overrides by width and pointer</Eyebrow>
                <div className="mt-3 grid gap-4 md:grid-cols-3">
                  {ov.map((o) => (
                    <div key={o.when}>
                      <div className="font-semibold text-ink">{o.when}</div>
                      <ul className="mt-1 space-y-0.5 type-small text-ink-2">{o.decls.map((d) => <li key={d.name}><Code>{d.name}</Code> {d.value}</li>)}</ul>
                    </div>
                  ))}
                </div>
              </div>
            </Sub>

            <Sub id="radii" title="Radii" note={<p>Pills are <Code>rounded-full</Code>: every button, the collapsed notes, the picker, the switch&apos;s segments. Cards take a named radius. <span className="font-semibold">Concentric rule:</span> a shape inside a rounded shape takes the outer radius less the distance between their edges, so the curves stay parallel: the phone menu&apos;s last row&apos;s bottom corners, which meet the menu&apos;s, are <Code>--menu-bar-row-radius-end</Code> = 24 − 1 − 5 = 18px; its other corners and every other row&apos;s are <Code>--menu-bar-row-radius</Code>, 12px (Adi&apos;s pick).</p>}>
              <div className="grid gap-3 md:grid-cols-4">
                {surf.radii.map((r) => (
                  <div key={r.name} className="rounded-note border border-card-edge bg-surface p-4">
                    <div className="h-16 border border-line-2 bg-sunken" style={{ borderRadius: r.value }} />
                    <div className="mt-3"><Code>{r.name}</Code> {r.value}</div>
                    <p className="mt-1 type-small leading-snug text-muted">{r.note}</p>
                    <p className="mt-1 type-small text-muted">{r.uses.map((u) => short(u.file)).join(", ")}</p>
                  </div>
                ))}
                <div className="rounded-note border border-card-edge bg-surface p-4">
                  <div className="relative flex h-28 flex-col gap-1 rounded-t-menu-bar-top rounded-b-card border border-line-2 bg-sunken p-[5px]">
                    <div className="flex-1 rounded-(--menu-bar-row-radius) rounded-t-(--menu-bar-row-radius-start) bg-surface" />
                    <div className="flex-1 rounded-(--menu-bar-row-radius) bg-surface" />
                    <div className="flex-1 rounded-(--menu-bar-row-radius) rounded-b-(--menu-bar-row-radius-end) bg-surface" />
                  </div>
                  <div className="mt-3"><Code>--menu-bar-row-radius-start</Code> 10px, <Code>--menu-bar-row-radius</Code> 12px, <Code>--menu-bar-row-radius-end</Code> 18px</div>
                  <p className="mt-1 type-small leading-snug text-muted">The phone menu: 16px top and 24px bottom outside, a 1px edge, rows 5px in; the first row&apos;s top corners and the last row&apos;s bottom corners concentric with the menu&apos;s (16 − 6, 24 − 6), every other row corner 12px.</p>
                </div>
              </div>
            </Sub>

            <Sub id="elevation" title="Elevation and edges" note={<p>White on white, set apart by a 1px edge (<Code>card-edge</Code>, black 8%) and, for what&apos;s raised, a soft wide shadow. Dark turns every shadow off and lifts with lighter grays instead. The contract&apos;s clauses are divided by one hairline. The header is glass: no ground or line, the page&apos;s color fading over a blur.</p>}>
              <Both>
                {(
                  <div className="grid grid-cols-2 gap-4">
                    {surf.shadows.map((x) => (
                      <div key={x.name} className="space-y-2">
                        <div className="h-14 rounded-note bg-surface" style={{ boxShadow: `var(${x.name})` }} />
                        <div className="type-small text-ink-2"><Code>{x.name}</Code></div>
                      </div>
                    ))}
                    <div className="space-y-2">
                      <div className="h-14 rounded-note border border-card-edge bg-surface" />
                      <div className="type-small text-ink-2"><Code>card-edge</Code></div>
                    </div>
                  </div>
                )}
              </Both>
              <div className="divide-y divide-line rounded-note border border-card-edge bg-surface">
                {surf.shadows.map((x) => (
                  <div key={x.name} className="grid gap-2 px-4 py-2 md:grid-cols-[180px_minmax(0,1fr)]">
                    <Code>{x.name}</Code>
                    <span className="type-small text-ink-2">{x.value} · {x.uses.map((u) => short(u.file)).join(", ")}</span>
                  </div>
                ))}
                <div className="grid gap-2 px-4 py-2 md:grid-cols-[180px_minmax(0,1fr)]">
                  <Code>.app-bar::before</Code>
                  <span className="type-small text-ink-2">{surf.glass.join("; ")}. Under Reduce transparency: solid, with a hairline.</span>
                </div>
              </div>
            </Sub>

            <Sub id="icons" title="Icons" note={<p>Material Symbols Rounded, path data copied into <Code>app/review/icons.ts</Code> (no icon font, no dependency), drawn in a 960 box and filled with <Code>currentColor</Code>. Filled for states, outlined for actions. Weight follows the stroke beside it: 600 in the open box and the switch, 400 in the notes, the strip and the phone&apos;s bar (at 19px, 400 matches the switch&apos;s 600 at 15px). Two icons are drawn, not Material: the chevron and the quote check&apos;s tick.</p>}>
              <Both>
                {(
                  <div className="space-y-4">
                    <IconRow label="States, 400 (notes)" items={[["flag", STATE_PATHS.flag], ["not found", STATE_PATHS.notfound], ["passed", STATE_PATHS.pass]]} cls={["text-flag-icon", "text-notfound-icon", "text-pass-icon"]} depends={[DEPENDS_RING, DEPENDS_DOT]} />
                    <IconRow label="States, 600 (open box)" items={[["flag", STATE_PATHS_600.flag], ["not found", STATE_PATHS_600.notfound], ["passed", STATE_PATHS_600.pass]]} cls={["text-flag-icon", "text-notfound-icon", "text-pass-icon"]} depends={[DEPENDS_RING_600, DEPENDS_DOT_600]} />
                    <IconRow label="Theme switch, 600 outlined" items={Object.entries(SWITCH_PATHS)} cls={["text-ink", "text-ink", "text-ink"]} />
                    <IconRow label="Phone bar and sheet, 400 outlined" items={Object.entries(BAR_PATHS)} cls={Object.keys(BAR_PATHS).map(() => "text-ink-2")} />
                    <IconRow label="Tablet picker, 400 filled" items={Object.entries(PICKER_PATHS)} cls={["text-picker-icon"]} />
                    <IconRow label="Handoff pill, 600 filled" items={[["ballot", BALLOT_PATH_600]]} cls={["text-picker-icon"]} />
                    <IconRow label="Phone bar's brief button, 400 outlined" items={[["ballot", BALLOT_PATH]]} cls={["text-ink-2"]} />
                    <IconRow label="Handoff copy, 400 outlined" items={[["content_copy", COPY_PATH]]} cls={["text-ink-2"]} />
                    <IconRow label="Handoff alert, 400 outlined" items={[["info", INFO_PATH]]} cls={["text-alert-icon"]} />
                    <div className="flex items-center gap-6"><ChevronDemo /><span className="text-brand"><Lockup /></span></div>
                  </div>
                )}
              </Both>
              <div className="divide-y divide-line rounded-note border border-card-edge bg-surface">
                {icons.map((i) => (
                  <div key={i.name} className="grid gap-2 px-4 py-3 md:grid-cols-[180px_minmax(0,1fr)]">
                    <Code>{i.name}</Code>
                    <p className="type-small leading-snug text-ink-2">{i.note}</p>
                  </div>
                ))}
              </div>
              <p className={`${SUB_BODY} text-ink-2`}><span className="font-semibold">The brand mark,</span> Crossed (<Code>BrandMark</Code>, <Code>docs/brand/crossed.svg</Code>): stroked at 14 in its 600-unit artboard, 19.55px tall (<Code>--logo-mark-size</Code>), 6.9px from the wordmark, in <Code>brand</Code>. The favicon is the same mark at a stroke of 26, the lightest that reads at 16px.</p>
            </Sub>

            <Sub id="layout" title="Layout" note={<LayoutNote />}>
              <LayoutStrings />
              <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
                <Frame w={393} h={852} theme="light" scale={0.5} label="Phone, 393 wide: Queue" />
                <Frame w={900} h={760} theme="light" scale={0.5} label="Tablet, 900 wide: Margin, no sidebar, the picker in the header" />
              </div>
              <Frame w={1440} h={860} theme="light" scale={0.58} label="Desktop, 1440 wide: Margin with the contracts sidebar, the contract centred" action="open-note" />
            </Sub>

            <Sub id="motion" title="Motion" note={<><p>Adi&apos;s picks (Dec 13 and Dec 14, from the motion rounds; the record is docs/decisions/2026-12-12-motion.md). On a phone the contract sheet comes up on a spring and goes down on a slower one, the scrim following it, and drags down to dismiss; the notes are full-width cards on one track: the finger moves them 1:1, and a swipe, a chevron or a decision moving on snaps on one spring (a swipe&apos;s with a little bounce). On phones and tablet the contract menu grows from its trigger and leaves faster, inside its frame. At every width a click on the theme switch cross-fades the page while the chosen pill, with the icons turning ink under it, glides to the new option. From 744 a note unfolds: the card grows out of the pill to the box, the pill&apos;s label and the box&apos;s title cross-fading on one line, the notes below moving on the same curve; when the cited line is out of view the contract scrolls to it on the same clock and curve, so each click is one movement, and the page never clamps at the bottom while it runs. A landing card opens the review through the loading screen (Dec 20, ChartReader&apos;s handoff): the page fades out, the screen fades in, shows for whole cycles of its loader, fades out, and the review fades in, the page&apos;s ground between each; the review&apos;s lockup and the browser&apos;s back fade back to the landing page with the card where it was. From 1280 a click on a contract in the sidebar fades the contract and notes through to the next one while the header and sidebar stay still, and the selected card glides to the clicked row with the rows&apos; selected text clipped to it, as the theme switch&apos;s pill does (Dec 21).</p><p>Springs are critically damped unless a bounce is given, with SwiftUI&apos;s response (the spring&apos;s period), sampled once a frame into keyframes so the compositor runs them; the code reads these roles through motionRoles() (app/review/motion.ts). A touch&apos;s direction is decided once, after 8px: sideways is the carousel&apos;s, up or down the note&apos;s scroll. Under Reduce motion nothing slides or grows: each motion has its fade.</p></>}>
              <VarTable title="Motion roles" rows={vars.motion} />
              <div className="space-y-2">
                <Eyebrow>Every timing in the code ({motion.length})</Eyebrow>
                <div className="divide-y divide-line rounded-note border border-card-edge bg-surface">
                  {motion.map((m) => (
                    <div key={`${m.file}:${m.line}`} className="grid gap-2 px-4 py-2 md:grid-cols-[220px_minmax(0,1fr)]">
                      <span className="type-small text-muted">{short(m.file)}:{m.line}</span>
                      <span className="flex flex-wrap gap-1">{m.found.map((f, i) => <Code key={i}>{f}</Code>)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </Sub>
          </Section>

          <Section id="components" title="Components" lede="Every component is the app's own, drawn here with the Northwind sample. Variants are closed: what isn't listed doesn't exist. States are read from each component's class string.">
            <Component name="Brand lockup" use="The header's left edge, on every screen, phones too. It links home. Never recolor the mark outside brand; never set the wordmark in the orange (3.34:1 is a graphic's contrast, not text's)." roles="brand, ink; type-wordmark; --logo-mark-size, --logo-gap">
              <Both>{<Lockup />}</Both>
            </Component>

            <Component name="Header and glass bar" use="One header per view, sticky at the top of its scroll area, laid out on Margin's grid. It holds the lockup, the handoff's pill and the theme switch; from 744 to 1279 the contract picker too, the pill left of it. On a phone it sits on the page's ground with no glass (nothing scrolls under it)." roles=".app-bar, --header-h 48, --header-pad-top 12, --nav-blur 40, --nav-fade 48, --nav-top 100%">
              <div className="grid items-start gap-6 md:grid-cols-2">
                <Frame w={1280} h={300} theme="light" scale={0.42} label="1280 and up: lockup on the sidebar's edge, switch on the notes'" />
                <Frame w={1280} h={300} theme="dark" scale={0.42} label="Dark" />
                <Frame w={900} h={300} theme="light" scale={0.58} label="744 to 1279: the picker left of the switch" />
                <Frame w={393} h={200} theme="light" scale={0.9} label="Under 744: lockup and switch only" />
              </div>
            </Component>

            <Component name="Theme switch" use="The only theme control: System (default, follows the device live), Light, Dark, kept in localStorage. A radio group: arrows move, Tab reaches the chosen one. Sized per width: 31px from 1280, the pill's height on tablet, 40px on a phone." roles="inset (track), seg-on, shadow-seg (shadow-seg-tab on tablet) on the gliding pill, ink (the copy of the icons clipped to it), muted (the real icons)" cls={classAfter("app/review/theme-switch.tsx", 'role="radio"')} file="app/review/theme-switch.tsx">
              <Both>{<ThemeSwitch />}</Both>
            </Component>

            <Component name="Contract picker and its menus" use="Changes contracts where there's no sidebar: in the header from 744 to 1279, in the phone's bottom bar under 744. From 1280 the sidebar lists the contracts instead. Both list the four samples only: a check run from /run is never listed; on its own page no row is chosen and the pill names the check. Variants: header (a note's pill with the blue description icon and a chevron) and bar (44px, no leading icon, unfold_more/unfold_less, the menu opening upward as wide as the note)." roles="surface, card-edge, pill-hover (the header's stroke on hover), sunken (pressed), shadow-card (menu), menu-active-tab (highlighted row), menu-company and menu-company-other (the companies), picker-icon, rounded-note (tablet menu) / rounded-t-menu-bar-top and rounded-b-card (phone menu)" cls={classAfter("app/review/contract-picker.tsx", "aria-controls")} file="app/review/contract-picker.tsx">
              <Both>{<PickerDemo data={data} />}</Both>
              <div className="grid items-start gap-6 md:grid-cols-3">
                <Frame w={900} h={420} theme="light" scale={0.46} action="menu" label="Tablet, open" />
                <Frame w={393} h={852} theme="light" scale={0.46} action="picker" label="Phone, open (light)" />
                <Frame w={393} h={852} theme="dark" scale={0.46} action="picker" label="Phone, open (dark)" />
              </div>
            </Component>

            <Component name="Notes (Margin)" use="One per rule in Margin's notes column, beside the line it belongs to. Collapsed: a pill with the state icon, the rule's title and a chevron. Open: the flag box in a card. One note open at a time; none at first." roles="surface, card-edge, pill-hover (a closed note's stroke on hover), sunken (pressed), shadow-card, rounded-full / rounded-t-note-top with rounded-b-note-bottom (rounded-b-note-top when Passed), chevron" cls={classAfter("app/review/margin.tsx", "aria-expanded={false}")} file="app/review/margin.tsx">
              <Both>{<div className="max-w-[352px]"><NotesDemo data={data} open={1} /></div>}</Both>
            </Component>

            <Component name="Flag box and its rows" use="What the app says about one rule, in Margin's open note and the phone's note. Rows in this order, each shown only when it has something: Contract (Margin only: no clause, a failed quote, several clauses), Finding, Rule, Depends on, Impact, Counter (flags), then Suggestion (a flag with no decision), Decision (passed) or the decided line. Labels in the eyebrow role, a divider from the value column." roles="line, faint (labels), ink (values), --box-pad-above/below 16, --box-value-at-note 104, --box-leading 1.7">
              <div className="space-y-8">
                <Labeled label="Flagged, suggested: I'll handle it"><Both pad={false}><div className="px-3 pb-3"><BoxDemo data={data} state="suggested-handle" /></div></Both></Labeled>
                <Labeled label="Flagged, suggested: Send to counsel"><Both pad={false}><div className="px-3 pb-3"><BoxDemo data={data} state="suggested-counsel" /></div></Both></Labeled>
                <Labeled label="Decided as suggested"><Both pad={false}><div className="px-3 pb-3"><BoxDemo data={data} state="decided" /></div></Both></Labeled>
                <Labeled label="Decided against the suggestion"><Both pad={false}><div className="px-3 pb-3"><BoxDemo data={data} state="overridden" /></div></Both></Labeled>
                <Labeled label="Dismissing: choosing a reason (the question --dismiss-question-gap 14.5px above the reasons, the reasons --dismiss-gap 10px apart, Cancel --dismiss-cancel-gap 7px under the last; each reason a pill stroked in btn-border-note, its label centred; Cancel muted text centred across the box)"><Both pad={false}><div className="px-3 pb-3"><BoxDemo data={data} state="dismissing" /></div></Both></Labeled>
                <Labeled label="Not found"><Both pad={false}><div className="px-3 pb-3"><BoxDemo data={data} state="notfound" /></div></Both></Labeled>
              </div>
            </Component>

            <Component name="State labels and icons" use="The state in the Finding row (icon at 600 and the word, in the state's ink) and on each collapsed note (icon at 400). The icon never stands alone where the state matters: the word says it. Flagged and Not found share a red, the two Passed states a green; the shapes and the words tell them apart." roles="flag-icon, notfound-icon, pass-icon, depends-icon; flag-ink, notfound-ink, pass-ink, depends-ink; --state-icon 1.15em, --state-icon-box">
              <Both>{<StatesDemo sample={data.sample} />}</Both>
            </Component>

            <Component name="Decision buttons" use="Three per flag, always in this order: Send to counsel, I'll handle it, Dismiss. Variants: suggested (outlined on a tint; exactly one, the pipeline's suggestion, until a decision), chosen (filled in ink, once decided), other. Never more than one suggested; never a primary that isn't the suggestion. Dismiss asks for a reason first." roles="suggest-bg, suggest-border, suggest-fg, suggest-hover; decided-bg, decided-fg; btn-bg, btn-border-note, btn-border-hover; type-button; cursor-pointer in every look; h-9 in a note (tap-area on touch), h-11 on a phone" cls={`${classConst("app/review/flag-box.tsx", "BTN")} ${classConst("app/review/flag-box.tsx", "BTN_OTHER").replace("${BTN}", "")}`} file="app/review/flag-box.tsx">
              <p className={`${SUB_BODY} text-ink-2`}>The three labels: <span className="font-semibold text-ink"><DecisionWords /></span>. Suggested and chosen look are shown in the flag box above.</p>
            </Component>

            <Component name="Contract document" use="The contract as a document, in Margin and in the phone's sheet, from one component (ContractDocument). The title, the parties line, then each clause: § number beside its heading, a run's section heading once (italic like every clause heading, since Dec 19; the title and § numbers upright), paragraphs, a hairline between clauses. With an open rule its quotes are underlined and its § number heavier; the sheet passes none." roles="doc-ink, doc-text, doc-faint, muted (parties), hairline (note-divider in Margin, note-rule in the sheet); type-title, type-clause, type-clause-head, type-section-head, type-ref; --clause-above/below 32, --parties-space 40, --run-gap 24">
              <Both pad={false}>{<DocDemo sample={data.sample} cited />}</Both>
            </Component>

            <Component name="Cited words, links and the quote check" use="Cited words: underlined, never highlighted. The open rule's quote solid (1.5px, 3px below), its other quotes dotted (1px). Links in the contract are blue with a 1px underline, 2px on hover; inside cited words they drop their own underline. The quote check speaks only when a quote failed; a match needs no words in the phone's box." roles="mark-line, mark-line-other, mark-ink; link; verified, error; cite-primary, cite-other, doc-link">
              <Both>{<div className="space-y-5"><CitedDemo sample={data.sample} /><LinkDemo /><QuoteChecks sample={data.sample} /></div>}</Both>
            </Component>

            <Component name="Phone note" use="Under 744 the review is one note at a time, always open, filling the height between the header and the bottom bar. Its heading and decision bar stay; the middle scrolls. The contract box shows the cited clause alone. A swipe or the chevrons move between notes." roles="surface, card-edge, shadow-note, note-rule, excerpt, excerpt-rule; type-box-title-lg; rounded-card">
              <div className="grid items-start gap-6 sm:grid-cols-3">
                <Frame w={393} h={852} theme="light" scale={0.46} label="Light" />
                <Frame w={393} h={852} theme="dark" scale={0.46} label="Dark" />
                <Frame w={393} h={852} theme="light" scale={0.46} action="decide" label="After a decision: the next undecided flag" />
              </div>
            </Component>

            <Component name="Bottom bar and chevron pill" use="The phone's only navigation: the full contract, the contract picker, and previous/next in one pill. Every control 44px and round, on no ground. The chevrons stop at the ends (disabled, not wrapping)." roles="surface, shadow-seg, ink-2, line-2 (disabled), sunken (pressed); --bar-h 44, --bar-icon 19" cls={classConst("app/review/queue.tsx", "CHEVRON_BTN")} file="app/review/queue.tsx">
              <States cls={classConst("app/review/queue.tsx", "ICON_BTN")} file="ICON_BTN, app/review/queue.tsx" />
            </Component>

            <Component name="Contract sheet (drawer)" use="The full contract on a phone, from the bottom. Its top corners are the card's 24px; its header is a close button on glass. It remembers where the reader left it, per contract, for the session. The page behind is inert; a tap outside or Escape closes it." roles="excerpt (ground), note-rule (its hairlines), sheet-close, scrim (the sheet's spread shadow), --sheet-title-size 30, --sheet-parties-gap 11, --sheet-close 40" cls={classConst("app/review/queue.tsx", "CLOSE_BTN")} file="app/review/queue.tsx">
              <div className="grid items-start gap-6 sm:grid-cols-3">
                <Frame w={393} h={852} theme="light" scale={0.46} action="drawer" label="Open (light)" />
                <Frame w={393} h={852} theme="dark" scale={0.46} action="drawer" label="Open (dark)" />
                <Frame w={393} h={852} theme="light" scale={0.46} action="drawer-scrolled" label="Scrolled: the words fade under the glass" />
              </div>
            </Component>

            <Component name="Handoff to counsel" use="What the reviewer pastes into the email to counsel, built from the review's decisions by lib/handoff.ts (structured fields only, nothing the model wrote in its own words): a memo, a brief rather than an email: a header block (Contract, Playbook, Checked, For counsel: N), the numbered issues, then Handled without counsel, To request from the vendor, Not listed and who decided what, with no greeting, sign-off or letter voice. Its entry appears only once Send to counsel is chosen on a note. From 744 it's the header's pill, in the tablet contract picker's look: ballot (filled, 600, the note box's state-icon size) in picker-icon and Counsel Brief, 15.5px on its right, the count spoken, not shown; it fades in from 0.95 over 200ms and keeps its place while hidden, so nothing beside it moves. On a phone the bottom bar's contract button widens to 91px to hold a ballot button, 47px wide with 15.5px right of its icon. From 744 it opens a dialog over the review: the overlay the page's ground at 60% over an 8px blur; the dialog at most 72 characters wide, 80% of the viewport tall and centred. Its glass header holds the subject on the left and the copy button and Close on the right, each in its own circle; a copy shows Copied under the button for 1.2s. Below, while notes are undecided, the info alert (MUI's standard info style at the email's size), then the email. On a phone it's a sheet like the contract's, on its ground, with its header: copy and close at the right edge, then, where the contract sheet's title starts, the overline Counsel brief 6px above the subject, the alert and the email. Copy takes the body only. Words: HANDOFF_WORDS." roles="surface, card-edge (the pill, the dialog), pill-hover (the pill's stroke on hover), picker-icon (the pill's icon), page at --handoff-veil over --handoff-blur (the overlay), shadow-card (the dialog), shadow-seg (copy, Close, the bar's container), excerpt (the phone's sheet), ink with type-heading (the subject), decided-bg and decided-fg (Copied, --radius-tip, --tip-*), alert-bg, alert-fg, alert-icon with type-alert (the alert, rounded-alert, --alert-*); --handoff-pill-pad-right 15.5, --handoff-measure 72ch, --handoff-dialog-x 24, --handoff-dialog-y 40, --handoff-dialog-h 80dvh, --handoff-subject-x 22, --handoff-bar-pad 12, --handoff-btn 36 (tap-area on touch), --handoff-body-top, --handoff-sheet-body-top; --motion-pill-*, --motion-bar-*, --motion-tip-*, --tip-hold, --motion-handoff-*" cls={classConst("app/review/handoff.tsx", "PILL")} file="PILL, app/review/handoff.tsx">
              <Both>{<HandoffDemo data={data} />}</Both>
              <div className="grid items-start gap-6 md:grid-cols-3">
                <Frame w={1280} h={760} theme="light" scale={0.42} action="handoff" label="1280 and up: the dialog over the review" />
                <Frame w={900} h={760} theme="dark" scale={0.42} action="handoff" label="744 to 1279 (dark): the dialog, the pill left of the picker" />
                <Frame w={393} h={852} theme="light" scale={0.46} action="handoff" label="Under 744: the sheet, from the bar's brief button" />
              </div>
            </Component>

            <Component
              id="copy-tip"
              name="Copy tip"
              use="What the copy button says under itself for 1.2s after a click, in the handoff's dialog and its phone sheet: Copied, or Couldn’t copy when nothing reached the clipboard (writeClipboard returns whether it worked). Words only, no icon, no hover tooltip; aria-hidden, the copy announced in a polite live region (Email copied, or Couldn’t copy). It keeps its words while it fades. Drawn here from CopyTip held open (its preview prop, /system only), beside each placement's Close."
              roles="decided-bg and decided-fg (Copied), tip-error-bg and tip-error-fg (Couldn’t copy: the Not found label's red with white in light, 5.49:1; 0.74 0.12 32 with black in dark, 8.69:1, Lc 56.7, Adi's choice), --tip-h 28, --tip-gap 8, --tip-pad-x 10, --tip-size 12.5 at 500, --radius-tip 8, --tip-hold 1.2s, --motion-tip-in 150, --motion-tip-out 100"
            >
              <Both>{<CopyTipDemo />}</Both>
            </Component>

            <Component
              id="loading"
              name="Loading screen"
              use="Between a landing card's click and the review (app/transition/page-transition.tsx; Adi's picks, Dec 20, /proto/loading): the page's ground, full page, no header. Dot Grid Ripple in the brand orange, centred, and the line under it in three steps (LOADING_WORDS), each a third of the time shown, the old words fading out as the new fade in, in one place. It shows for 4000ms rounded up to a whole number of the loader's 1.8s cycles (5400ms), so it leaves as the loader is back on its first frame, and never before the review is there. role=status, labelled with the contract it opens; the leaving words aria-hidden; it holds focus while it shows, with no ring. Only a landing card opens it: a direct link, a reload, the review's contract lists and /run open the review without it. Held here on its first step, in a frame."
              roles="page (the ground), brand (the dots, 3.34:1 in light as a graphic), muted with type-loading-line (Drummond italic 450, 18.5px at 1.45: --loading-line-*); --loader-size 48, --loading-gap 24; below 744 --loader-size-phone 49 and --loading-line-size-phone 20 (leading 29); --motion-page-out 210, --motion-page-in 300, --ease-fade, --motion-page-fade 150, --motion-loading-hold 4000, --motion-loading-cycle 1800, --motion-status-* (the words' swap)"
              file="LoadingScreen, app/transition/loading-screen.tsx"
            >
              <Both>{<LoadingScreen company="Northwind" held={0} className="min-h-72 rounded-note" />}</Both>
              {/* At a phone width: a 390 frame taking the phone roles (which the screen sets itself below 744), held on the
                  longest step. */}
              <Both>
                <div className="type-small text-muted">390 wide (below 744): the loader 49px, the line 20px, on the longest step</div>
                <div className="mt-2 w-[390px] max-w-full [--loader-size:var(--loader-size-phone)] [--loading-line-size:var(--loading-line-size-phone)]">
                  <LoadingScreen company="Northwind" held={1} className="min-h-96 rounded-note" />
                </div>
              </Both>
            </Component>

            <Component
              id="landing"
              name="Landing page: sample card and playbook rule"
              use="The landing page (/, Dec 18): Adi's illustration (still), the heading and the line under it, the four saved runs as sample cards (4 in a row from 1280; from 744 to 1279 all six in 3 columns, Greenhouse and Traceable only there; one column of four on phones), then the playbook under the title Contract Rules (SectionTitle: Drummond 500 at 24px, centred over the two columns, a 1px line in note-divider on each side from the rules' edge to 16px from the title; 84px below the cards and 60px above the rules, the cards 56px below the line; no overline over the cards, no line under the title), read-only, two columns of five from 744 reading down each, every rule as tall as the tallest (on a phone each as tall as its content; the page's sides Queue's padding there). A sample card's preview has its own height at every width, over the text box (200px on a phone, 222 from 744 to 1279, 264 from 1280; no card is 3:4), the page at 0.4× on a phone, 0.32× from 744 to 1279 and 0.3× from 1280, scaled with a transform instead of CSS zoom on a touch screen from 744: the preview box holds the contract's first page drawn by ContractDocument at 0.3× with CSS zoom (real text, cut at the box's bottom, Soft's shadow as drop-shadows so it follows the cut corner), its top-right corner curled: the page cut along a diagonal fold 27px from the corner and the flap folded flat over it, white in light and a dim gray in dark, with a faint shadow and no shading. Then the company and the contract's title, 16px on every side, so the text box is the same height at every width and the preview takes the rest. Its link is the company and the title, stretched over the card, so the preview's own links (an address in the contract) never sit inside it; the preview is inert and hidden from screen readers. A playbook rule is an open note's look with nothing to press: the title and Required or Preferred, then Rule, Clause (its subject) and Counter (the standard fix) in the box's rows, no value in quotation marks. Words: LANDING_WORDS."
              roles="--landing-top (32px, the header to the illustration), --landing-illus-gap (24px, the illustration to the heading), --landing-samples-gap (80px, the line to the samples), --landing-title-gap (100px, the samples to Contract Rules), and on a phone their --landing-*-phone roles (16, 10, 24, 60, 60), type-landing-heading (Drummond, 34px), type-landing-lede (Acumin), type-landing-section (Drummond, Contract Rules), doc-ink, muted; font-sample-company (550, the card's company); surface, card-edge (at rest and on hover), --sample-rise (6px, the page and curl rising on hover) over --motion-sample-rise (250ms) on --ease-menu-in, focus (the ring, brand orange), sample-ground (the preview box: 0.99 in light, excerpt's value; 0.18 in dark), --sample-preview-md (222px, the preview from 744 to 1279) and --sample-zoom-md (0.32, its page's scale there), --sample-preview-xl (264px, the preview from 1280), --sample-zoom (0.3 from 1280; from 744 to 1279 --sample-zoom-md, 0.32; on a phone --sample-zoom-phone, 0.4) and --sample-title-phone (the page's title on a phone, 9.8px on screen), --sample-head-weight-phone and --sample-ref-weight-phone (its headings 510 and § numbers 460 on a phone); sample-page-phone, sample-ground-phone and sample-divider-phone (on a phone the samples' section sets doc-bg, sample-ground and note-divider to them: in dark 0.22, 0.075 and 0.3, in light the roles' own values), doc-bg and --drop-sample-page (the page; 3.6% and 4.8% in light, off in dark; on a phone --drop-sample-page-phone, 6% and 8%), sample-flap and sample-curl-shadow (the curl; the flap 0.22 in dark, on a phone sample-flap-phone, 0.269; --sample-curl-cut 26.88, --sample-curl-flap, --sample-curl-shadow-x -1.2, -y 1.8, -blur 2.4), note-divider; type-box-title, type-eyebrow; --landing-illus-w 320, --landing-top 32, --landing-illus-gap 24, --landing-lede-gap 16, --landing-samples-gap 80 (to the cards), --landing-title-gap 100 (from them to Contract Rules), on a phone --landing-top-phone 16, --landing-illus-gap-phone 10, --landing-lede-gap-phone 24, --landing-samples-gap-phone 60 and --landing-title-gap-phone 60, --landing-rules-gap 60 (from it to the rules), --landing-section-rule-gap 16 (each line to the title), --sample-preview-phone 200 (phones), --sample-gap 24, --sample-text-pad 16, --sample-zoom 0.3, --sample-inset 16, --playbook-gap 24"
              file="app/landing/landing.tsx"
            >
              <Both>
                {
                  <div className="flex flex-wrap items-start gap-4">
                    <div className="w-[240px] shrink-0">
                      <SampleCard s={data.sample} />
                    </div>
                    <div className="min-w-0 flex-1 basis-[280px]">
                      <PlaybookRule r={playbook.rules[0]} />
                    </div>
                  </div>
                }
              </Both>
            </Component>
          </Section>

          <Section id="patterns" title="Patterns" lede="How the pieces work together on the review. Each is what the app does today.">
            <div className="grid gap-4 md:grid-cols-2">
              {PATTERNS.map((p) => (
                <div key={p.name} className="rounded-note border border-card-edge bg-surface p-5">
                  <h3 className="type-box-title text-doc-ink">{p.name}</h3>
                  <ol className="mt-3 list-decimal space-y-1.5 pl-5 leading-(--box-leading) text-ink">{p.steps.map((x) => <li key={x}>{x}</li>)}</ol>
                  {p.note && <p className="mt-3 type-small leading-snug text-muted">{p.note}</p>}
                </div>
              ))}
            </div>
            <div className="space-y-8">
              <Labeled label="Partially Passed"><Both pad={false}><div className="px-3 pb-3"><BoxDemo data={data} state="depends" /></div></Both></Labeled>
              <Labeled label="A failed quote (constructed: no saved run has one; a real rule with its quote marked unverified)"><Both pad={false}><div className="px-3 pb-3"><BoxDemo data={data} state="failed" /></div></Both></Labeled>
              <Labeled label="Dismissed with a reason"><Both pad={false}><div className="px-3 pb-3"><BoxDemo data={data} state="dismissed" /></div></Both></Labeled>
              <Labeled label="Passed"><Both pad={false}><div className="px-3 pb-3"><BoxDemo data={data} state="passed" /></div></Both></Labeled>
            </div>
          </Section>

          <Section id="content" title="Content" lede="The app speaks plainly, in the reader's words, and never as a lawyer.">
            <ul className="grid gap-3 md:grid-cols-2">
              {VOICE.map((v) => (
                <li key={v.rule} className="rounded-note border border-card-edge bg-surface p-4">
                  <p className="font-semibold text-ink">{v.rule}</p>
                  <p className="mt-1 leading-(--box-leading) text-ink-2">{v.why}</p>
                </li>
              ))}
            </ul>
            <FixedWords pipeline={pipelineLabels()} />
          </Section>

          <Section id="accessibility" title="Accessibility" lede="Held in code: the color report fails a build-breaking pair, every control is reachable without a pointer, and nothing moves that the reader turned motion off for.">
            <div className="grid gap-4 md:grid-cols-2">
              {A11Y.map((a) => (
                <div key={a.title} className="rounded-note border border-card-edge bg-surface p-5">
                  <h3 className="type-box-title text-doc-ink">{a.title}</h3>
                  <p className="mt-2 leading-(--box-leading) text-ink">{a.body}</p>
                </div>
              ))}
            </div>
            <div className="space-y-4">
            <div className="space-y-2">
              <Eyebrow>Adi&apos;s exceptions ({choices.length}), from lib/color/roles.ts</Eyebrow>
              <div className="divide-y divide-line rounded-note border border-card-edge bg-surface">
                {choices.map((p) => (
                  <div key={`${p.what}-${p.theme}`} className="grid gap-2 px-4 py-2 md:grid-cols-[minmax(0,1fr)_90px_220px]">
                    <span className="text-ink">{p.what}</span>
                    <span className="text-ink-2">{p.theme}</span>
                    <Contrast x={p[p.theme]} choice />
                  </div>
                ))}
              </div>
            </div>
            <WordTable rows={ariaLabels().map((a) => ["aria-label", a.label, short(a.file)])} />
            </div>
          </Section>
        </main>
      </div>
    </div>
  );
}

// ---------- Section pieces ----------

function VarTable({ title, rows }: { title: string; rows: { name: string; value: string; note: string }[] }) {
  let last = "";
  return (
    <div className="space-y-2">
      <Eyebrow>{title} ({rows.length})</Eyebrow>
      <div className="divide-y divide-line rounded-note border border-card-edge bg-surface">
        {rows.map((v) => {
          const show = v.note !== last;
          last = v.note;
          return (
            <div key={v.name} className="grid gap-2 px-4 py-2 md:grid-cols-[230px_150px_minmax(0,1fr)]">
              <Code>{v.name}</Code>
              <span className="flex items-center gap-2 text-ink">
                {/^\d+(\.\d+)?px$/.test(v.value) && <span className="inline-block h-2 rounded-full bg-line-2" style={{ width: Math.min(parseFloat(v.value), 140) }} />}
                {v.value}
              </span>
              <span className="type-small leading-snug text-muted">{show ? v.note : "″"}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function IconRow({ label, items, cls, depends }: { label: string; items: [string, string][]; cls: string[]; depends?: [string, string] }) {
  return (
    <div>
      <div className="type-small text-muted">{label}</div>
      <div className="mt-1 flex flex-wrap items-center gap-4">
        {items.map(([name, d], i) => (
          <span key={name} className="inline-flex items-center gap-1.5 type-small text-ink-2"><Icon d={d} className={cls[i]} /> {name}</span>
        ))}
        {depends && (
          <span className="inline-flex items-center gap-1.5 type-small text-ink-2">
            <svg aria-hidden viewBox={MS_VIEWBOX} width={20} height={20}><path d={depends[0]} className="fill-pass-icon" /><path d={depends[1]} className="fill-flag-icon" /></svg> partially passed
          </span>
        )}
      </div>
    </div>
  );
}

function Component({ name, use, roles, cls, file, id, children }: { name: string; use: string; roles: string; cls?: string; file?: string; id?: string; children?: React.ReactNode }) {
  return (
    <div id={id} className="scroll-mt-24 space-y-4">
      <h3 className="type-box-title-lg text-doc-ink">{name}</h3>
      <div className={`space-y-2 ${SUB_BODY}`}>
        <p className="text-ink">{use}</p>
        <p className="text-muted"><span className="font-semibold text-ink-2">Roles:</span> {roles}</p>
      </div>
      {children}
      {cls && file && <States cls={cls} file={file} />}
    </div>
  );
}

function Labeled({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <Eyebrow>{label}</Eyebrow>
      {children}
    </div>
  );
}

function WordTable({ rows }: { rows: string[][] }) {
  return (
    <div className="divide-y divide-line rounded-note border border-card-edge bg-surface">
      {rows.map((r, i) => (
        <div key={i} className="grid gap-2 px-4 py-2 md:grid-cols-[200px_minmax(0,1fr)_200px]">
          <span className="font-medium text-ink">{r[0]}</span>
          <span className="text-ink">{r[1]}</span>
          <span className="type-small text-muted">{r[2]}</span>
        </div>
      ))}
    </div>
  );
}

function LayoutNote() {
  return (
    <>
      <p><span className="font-semibold">Three widths.</span> Under 744: Queue, one note at a time in <Code>PHONE_SHELL</Code>; the page never scrolls, only the note. 744 to 1279: Margin with two columns, the contract and the notes (340px), the picker in the header. From 1280: Margin with three tracks, the contracts sidebar (232px), the contract (at most 624px) and the notes (352px), the contract centred from 1424 wide.</p>
      <p><span className="font-semibold">Measure.</span> The contract runs 88 characters a line at 1280 and 1024 and 91 at 1440, at 17.5px; about 51 on a 768 tablet. If it changes, narrow the column; never shrink the type. Notes sit beside the line they belong to (the cited quote&apos;s first line), pushed down past the one above.</p>
    </>
  );
}

// ---------- Content ----------

const PRINCIPLES = [
  { title: "The contract is the page", rule: "The contract's own words fill the screen; what ClauseCheck says sits beside them in the margin, in another family. On a phone the note carries the cited clause, and the full contract is one tap away.", why: "Dana failed by reading the hit, not finding it. The words have to be in front of her, where they are in the contract, every time.", source: "BRIEF.md (the moment); docs/decisions/2026-12-07-review-screen-margin-queue.md" },
  { title: "Every quote is verified", rule: "A quote is checked word for word in code before it's shown. One that fails is marked as failed, goes to counsel, and is never drawn as a match.", why: "A tool that misquotes a contract is worse than none: the reader stops reading the source.", source: "lib/pipeline/quote-check.ts; BRIEF.md (why not a chat)" },
  { title: "The model never writes legal wording", rule: "Suggested wording is the playbook's standard fix, written by counsel. Impact cites only the contract or the playbook. The model picks the route; the reader decides.", why: "ClauseCheck is the first pass before counsel, not legal advice. The standard fixes are counsel's words.", source: "BRIEF.md (AI vs the person); CLAUDE.md (Product)" },
  { title: "No containers where space will do", rule: "White on white. Space separates sections: no box above the clauses, no line under the parties line or between a run's clauses, a front box removed. A card only where something lifts: a note, a menu, the sheet.", why: "Every box and line competes with the contract for attention; space separates without adding anything to read.", source: "docs/decisions/2026-12-08-surfaces.md, 2026-12-10-notes-align.md, 2026-12-10-sections.md" },
  { title: "Roles, not literals", rule: "A component names a color, type or spacing role, never a value. Every role has a light and a dark value. A new value is a new role in app/globals.css, checked by the color report.", why: "One change in one place reaches every screen, and the report can check every pair the screen paints.", source: "app/globals.css; lib/color/roles.ts; CLAUDE.md (Pipeline)" },
  { title: "Every rule ends in a state, with its words", rule: "Flagged, Not found or Passed (Partially Passed when it depends on a document that wasn't uploaded), each with the clause, its § number and the reason. Nothing is left blank.", why: "A missing clause is a finding, not a gap: it becomes a flag, and counsel sees it.", source: "BRIEF.md (why not a chat, 1)" },
];

const PATTERNS = [
  { name: "Reviewing a rule", steps: ["Open its note (Margin) or reach it with the chevrons or a swipe (phone).", "Read the Finding beside the underlined quote.", "Read the Rule, Impact and Counter rows, then the Suggestion."], note: "Margin opens nothing at first; the phone opens the first note." },
  { name: "Deciding", steps: ["Choose one of the three buttons; the suggested one is outlined on a tint.", "The chosen button fills; no line records the decision above the buttons. Clicking it again clears the decision.", "The review moves to the next note that needs a decision: in Margin the next below in the notes column, else the first from the top; on a phone the next in rule order. With none left, the note stays open."] },
  { name: "Dismissing with a reason", steps: ["Choose Dismiss.", "Pick one of the three reasons: no free text.", "Cancel goes back to the three buttons."], note: "A dismissal without a reason doesn't exist." },
  { name: "Explain (the Impact row)", steps: ["Impact explains what the clause means for the reader, always shown, no toggle.", "It cites only the contract or the playbook."], note: "BRIEF.md calls it Explain; the box has shown it as the Impact row since Dec 8." },
  { name: "Not found", steps: ["The note sits beside the parties line (no clause to sit by).", "The Contract row says what was searched: \"Searched all N clauses. None addresses this rule.\"", "It's suggested for counsel."] },
  { name: "Partially Passed", steps: ["A passed rule that depends on a document that wasn't uploaded.", "The Depends on row names the document and why.", "The Decision row says which document to ask the vendor for. No decision needed."] },
  { name: "A failed quote", steps: ["The state reads \"Needs your judgment\" with the flag icon.", "The Contract row (or the phone box's check line) shows the failure in the flag's ink (flag-ink), the color of \"Needs your judgment\".", "It's suggested for counsel."] },
  { name: "Switching contracts", steps: ["From 1280: the sidebar. 744 to 1279: the header's picker. Under 744: the bottom bar's picker.", "Choosing one loads it at the top, every note collapsed (the phone opens its first)."] },
  { name: "The drawer (phone)", steps: ["The bottom bar's description button opens the full contract from the bottom.", "It opens at the top the first time, then where the reader left it, per contract, for the session.", "Close, a tap outside or Escape closes it; focus returns to the button."] },
];

const VOICE = [
  { rule: "Say what the contract says, then what it means", why: "The Finding states the fact; Impact says the consequence. A finding that only restates the rule is cut (restatement.ts): the Rule row already says it." },
  { rule: "Name the clause", why: "§3.2, not \"a renewal clause\". The reader has to be able to find it in the PDF." },
  { rule: "Fixed words are fixed", why: "The decisions, reasons, row labels and states below are the product's vocabulary. Don't vary them per screen; don't add synonyms." },
  { rule: "No legal advice, no hedging", why: "The app suggests a route and says why; it doesn't say what's legal. It doesn't soften a flag either: \"Flagged\", not \"may be an issue\"." },
  { rule: "Sentence case, curly quotes, no exclamation marks", why: "\"Send to counsel\", \"I’ll handle it\". Labels take no period; sentences do. The Suggestion's action is a title with no period." },
  { rule: "Numbers as digits", why: "\"24-month periods\", \"30 days\", \"Searched all 15 clauses\": the reader is scanning for numbers." },
];

const A11Y = [
  { title: "Contrast", body: "Text keeps |Lc| 75 and 4.5:1 on every ground it sits on; icons, rings and bars 3:1. `npm run color-report` checks every pair in both themes and fails the build otherwise, except the pairs Adi kept under target (listed below): text among them still holds 4.5:1." },
  { title: "Tap targets", body: "44px tall on touch. On a phone the controls are drawn at it: the bar (--bar-h) and the decision buttons (h-11); the sheet's close and the switch are 40px and reach past it through a ::before. From 744 they're drawn as with a mouse (the pills 34.3px, the decision buttons 36, Cancel 32, the brief's circles 36), and tap-area adds an invisible ::before, --tap-h (44px) tall, that never overlaps a neighbor's. The switch's segments reach 10px above and below at every width." },
  { title: "Focus", body: "Every control shows a 2px ring in the focus role, 2px out, on keyboard focus only (:focus-visible). The sheet takes focus to its close button and gives it back when it closes; the picker's list takes focus and returns it." },
  { title: "Keyboard", body: "No shortcuts (Adi removed them on Dec 8). Tab and Enter or Space reach everything; the switch and the picker's list use the arrow keys, Home and End; Escape closes the sheet and the list." },
  { title: "Reduced motion and transparency", body: "Under Reduce motion the chevrons don't turn, nothing slides or grows (the phone's notes cross-fade in 150ms, its contract sheet fades in 200ms, the contract menus fade 120ms in and 100ms out, a theme change is a 150ms cross-fade with the pill jumping, and Margin's box fades in over 150ms and out over 100ms while the notes jump) and scrolling jumps. Under Reduce transparency the glass header is solid with a hairline." },
  { title: "Screen readers", body: "Icons are aria-hidden; the words beside them carry the meaning. The phone announces each note (\"title, n of N\") in a polite live region. Every icon button has a label (below); decision buttons use aria-pressed; notes use aria-expanded." },
];

const SPECIMEN: Record<string, string> = {
  "type-ui": "The contract renews automatically for 24-month periods.",
  "type-clause": "Thereafter, this Agreement shall automatically renew for successive twenty-four (24) month periods.",
  "type-clause-head": "Renewal",
  "type-section-head": "§14 Definitions",
  "type-ref": "§3.2",
  "type-ref-cited": "§3.2",
  "type-title": "Master Subscription Agreement",
  "type-landing-section": "Contract Rules",
  "type-heading-lg": "Auto-renewal term ≤ 12 months",
  "type-heading": "Auto-renewal term ≤ 12 months",
  "type-wordmark": "ClauseCheck",
  "type-box-title": "Auto-renewal term ≤ 12 months",
  "type-box-title-lg": "Auto-renewal term ≤ 12 months",
  "type-lede": "The first pass before counsel.",
  "type-small": "Matches the contract word for word",
  "type-eyebrow": "Finding",
  "type-tag": "Required",
  "type-button": "Send to counsel",
};

// ---------- Helpers ----------

function short(file: string) {
  return file.replace(/^app\/review\//, "").replace(/^app\//, "");
}

function camel(prop: string) {
  return prop.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
}

function classifyVars(vars: { name: string; value: string; note: string }[]) {
  const isType = (n: string) => /^--font-|-(size|leading|weight|tracking|features|style|transform|numeric|font)$|^--(ui|clause|ref|title|heading|box-title|wordmark|eyebrow|tag|button|lede|small)-/.test(n) && !/-(gap|pad|above|below)/.test(n);
  const isSpace = (n: string) => /gap|pad|above|below|space|indent|-x(-|$)|bottom|page-top|value-at|offset|edge-extra|-at-/.test(n);
  const isMotion = (n: string) => /^--(motion-|ease-|unfold-|fold-)|^--note-card-gap$|^--chevron-press-fade$/.test(n);
  const rest = vars.filter((v) => !isMotion(v.name));
  return {
    type: rest.filter((v) => isType(v.name)),
    spacing: rest.filter((v) => !isType(v.name) && isSpace(v.name)),
    sizes: rest.filter((v) => !isType(v.name) && !isSpace(v.name)),
    motion: vars.filter((v) => isMotion(v.name)),
  };
}
