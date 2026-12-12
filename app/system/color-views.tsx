"use client";
// /system's Color section (Adi's pick, Dec 12, "Two columns"), drawn from the generated data (lib/system/source.ts:
// every role in both themes, where it's set, its job, and the color report's pairs). Roles are grouped by job; each is
// a row with a light column and a dark column, each on its own theme's ground with that theme's pairs, Adi's choices
// marked. Where the two columns don't fit side by side (under 768), they stack: light first, then dark.

import type { ColorRole, PairRow } from "../../lib/system/source.ts";

type Job = { id: string; title: string; purpose: string };
type Deco = { what: string; light: { lc: number; ratio: number }; dark: { lc: number; ratio: number } };
type Theme = "light" | "dark";

const short = (f: string) => f.replace(/^app\/review\//, "").replace(/^app\//, "");
const Code = ({ children }: { children: React.ReactNode }) => <code className="h-fit w-fit rounded-[4px] bg-sunken px-1 py-px font-mono text-[12.5px] text-ink">{children}</code>;
const Eyebrow = ({ children }: { children: React.ReactNode }) => <div className="type-eyebrow text-faint">{children}</div>;

export function ColorViews({ roles, pairs, decorative, jobs }: { roles: ColorRole[]; pairs: PairRow[]; decorative: Deco[]; jobs: Job[] }) {
  const page = { light: roles.find((r) => r.name === "page")!.light, dark: roles.find((r) => r.name === "page")!.dark };
  const groups = [...jobs, { id: "other", title: "Other", purpose: "Roles not yet given a job on this page." }]
    .map((j) => ({ ...j, roles: roles.filter((r) => r.job === j.id) }))
    .filter((g) => g.roles.length);
  const pairsOf = (name: string) => pairs.filter((p) => p.fg === name || p.bg === name);
  return (
    <div className="space-y-8">
      <TwoColumns groups={groups} page={page} pairsOf={pairsOf} />
      <Decorative decorative={decorative} />
    </div>
  );
}

// ---------- Pieces ----------

/** A role's color as it paints: an alpha role over its theme's page. */
const paint = (value: string, ground: string) => `linear-gradient(${value}, ${value}), ${ground}`;

function Score({ x, choice }: { x: PairRow["light"]; choice: boolean }) {
  return (
    <span className={`tabular-nums ${x.pass ? "" : "text-error"}`}>
      Lc {Math.abs(x.lc).toFixed(1)} · {x.ratio.toFixed(2)}:1
      {choice && x.choice ? <span className="ml-1.5 rounded-full bg-sunken px-1.5 py-px type-small text-ink">Adi&apos;s choice</span> : null}
      {!x.pass ? " · fails" : ""}
    </span>
  );
}

function Uses({ r }: { r: ColorRole }) {
  return <span className="type-small text-muted">{r.uses.length ? `Set in ${r.uses.map((u) => short(u.file)).join(", ")}` : "Set by no component"}</span>;
}

type Group = Job & { roles: ColorRole[] };
type Pages = { light: string; dark: string };

function GroupHead({ g }: { g: Group }) {
  return (
    <div>
      <h4 className="type-box-title text-doc-ink">{g.title} <span className="font-sans text-[14px] font-normal text-muted">{g.roles.length}</span></h4>
      <p className="mt-1 text-[length:var(--sys-sub-size,var(--ui-size))] leading-[var(--sys-sub-leading,var(--ui-leading))] text-ink-2">{g.purpose}</p>
    </div>
  );
}

// ---------- Two columns ----------

function TwoColumns({ groups, page, pairsOf }: { groups: Group[]; page: Pages; pairsOf: (n: string) => PairRow[] }) {
  const cell = (r: ColorRole, t: Theme) => {
    const ps = pairsOf(r.name);
    const value = t === "light" ? r.light : r.dark;
    const hexv = t === "light" ? r.lightHex : r.darkHex;
    return (
      <div className={`ds-${t} min-w-0 bg-page p-3 text-ink`}>
        <div className="mb-2 type-eyebrow text-faint xl:hidden">{t === "light" ? "Light" : "Dark"}</div>
        <div className="flex items-center gap-3">
          <span className="size-12 shrink-0 rounded-[12px] border border-card-edge" style={{ background: paint(value, t === "light" ? page.light : page.dark) }} />
          <span className="min-w-0 type-small leading-snug text-ink-2">{hexv}<br /><span className="break-all text-muted">{value.replace("oklch", "")}</span></span>
        </div>
        {ps.length > 0 && (
          <ul className="mt-2 space-y-1 type-small">
            {ps.map((p) => (
              <li key={p.what} className="leading-snug">
                <span className="text-ink-2">{p.what}</span>
                <br />
                <Score x={t === "light" ? p.light : p.dark} choice={p.choiceTheme === t} />
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  };
  return (
    <div className="space-y-10">
      {groups.map((g) => (
        <section key={g.id} className="space-y-4">
          <GroupHead g={g} />
          <div className="overflow-hidden rounded-note border border-card-edge">
            <div className="hidden grid-cols-[220px_minmax(0,1fr)_minmax(0,1fr)] border-b border-line bg-surface xl:grid">
              <div className="px-3 py-2"><Eyebrow>Role</Eyebrow></div>
              <div className="px-3 py-2"><Eyebrow>Light</Eyebrow></div>
              <div className="px-3 py-2"><Eyebrow>Dark</Eyebrow></div>
            </div>
            {g.roles.map((r) => (
              <div key={r.name} className="grid grid-cols-1 border-b border-line last:border-b-0 md:grid-cols-2 xl:grid-cols-[220px_minmax(0,1fr)_minmax(0,1fr)]">
                <div className="space-y-1 bg-surface px-3 py-2 md:col-span-2 xl:col-span-1 xl:py-3">
                  <Code>{r.name}</Code>
                  <div><Uses r={r} /></div>
                </div>
                {cell(r, "light")}
                {cell(r, "dark")}
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

// ---------- Decorative ----------

function Decorative({ decorative }: { decorative: Deco[] }) {
  return (
    <section className="space-y-2">
      <Eyebrow>Decorative pairs (printed by the color report, not held to a target)</Eyebrow>
      <div className="divide-y divide-line rounded-note border border-card-edge bg-surface">
        {decorative.map((d) => (
          <div key={d.what} className="grid gap-1 px-4 py-2 sm:grid-cols-[minmax(0,1fr)_140px_140px]">
            <span className="text-ink">{d.what}</span>
            <span className="tabular-nums text-ink-2">Light {d.light.ratio.toFixed(2)}:1</span>
            <span className="tabular-nums text-ink-2">Dark {d.dark.ratio.toFixed(2)}:1</span>
          </div>
        ))}
      </div>
    </section>
  );
}
