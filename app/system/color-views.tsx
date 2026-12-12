"use client";
// /system's Color section, drawn three ways from the same generated data (lib/system/source.ts: every role in both
// themes, where it's set, its job, and the color report's pairs). A picker chooses the view; ?color=jobs|columns|contrast
// opens one directly. Every view keeps every role, both themes, the values, where each is used and the pairs' contrast,
// Adi's choices marked.

import { useEffect, useState } from "react";
import type { ColorRole, PairRow } from "../../lib/system/source.ts";

type Job = { id: string; title: string; purpose: string };
type Deco = { what: string; light: { lc: number; ratio: number }; dark: { lc: number; ratio: number } };
type Theme = "light" | "dark";

const VIEWS = [
  { id: "jobs", label: "By job", note: "Roles grouped by what they do, each a large swatch split light | dark, its pairs folded under it." },
  { id: "columns", label: "Two columns", note: "Every role as a row, light and dark as two full columns, each on its own theme's ground, with that theme's pairs." },
  { id: "contrast", label: "Contrast first", note: "Every pair drawn as it appears, text or graphic on its ground, in both themes with Lc and ratio; the role table after." },
] as const;
type View = (typeof VIEWS)[number]["id"];

const short = (f: string) => f.replace(/^app\/review\//, "").replace(/^app\//, "");
const Code = ({ children }: { children: React.ReactNode }) => <code className="h-fit w-fit rounded-[4px] bg-sunken px-1 py-px font-mono text-[12.5px] text-ink">{children}</code>;
const Eyebrow = ({ children }: { children: React.ReactNode }) => <div className="type-eyebrow text-faint">{children}</div>;

export function ColorViews({ roles, pairs, decorative, jobs }: { roles: ColorRole[]; pairs: PairRow[]; decorative: Deco[]; jobs: Job[] }) {
  const [view, setView] = useState<View>("jobs");
  useEffect(() => {
    const v = new URLSearchParams(location.search).get("color");
    if (VIEWS.some((x) => x.id === v)) setView(v as View);
  }, []);
  const choose = (v: View) => {
    setView(v);
    const url = new URL(location.href);
    url.searchParams.set("color", v);
    history.replaceState(null, "", url);
  };
  const page = { light: roles.find((r) => r.name === "page")!.light, dark: roles.find((r) => r.name === "page")!.dark };
  const groups = [...jobs, { id: "other", title: "Other", purpose: "Roles not yet given a job on this page." }]
    .map((j) => ({ ...j, roles: roles.filter((r) => r.job === j.id) }))
    .filter((g) => g.roles.length);
  const pairsOf = (name: string) => pairs.filter((p) => p.fg === name || p.bg === name);

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <div role="group" aria-label="How to show the colors" className="inline-flex flex-wrap gap-1 rounded-full bg-inset p-1">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              aria-pressed={view === v.id}
              onClick={() => choose(v.id)}
              className={`h-9 cursor-pointer rounded-full px-4 font-medium transition-[background-color,color] duration-150 ${view === v.id ? "bg-surface text-ink shadow-seg" : "text-muted hover:text-ink"}`}
            >
              {v.label}
            </button>
          ))}
        </div>
        <p className="text-ink-2">{VIEWS.find((v) => v.id === view)!.note}</p>
      </div>

      {view === "jobs" && <ByJob groups={groups} page={page} pairsOf={pairsOf} />}
      {view === "columns" && <TwoColumns groups={groups} page={page} pairsOf={pairsOf} />}
      {view === "contrast" && <ContrastFirst pairs={pairs} roles={roles} groups={groups} page={page} />}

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

function PairList({ pairs }: { pairs: PairRow[] }) {
  if (!pairs.length) return <p className="type-small text-muted">No checked pair: decorative, or part of another role.</p>;
  return (
    <ul className="divide-y divide-line">
      {pairs.map((p) => (
        <li key={p.what} className="grid gap-x-3 gap-y-0.5 py-1.5 type-small sm:grid-cols-[minmax(0,1fr)_auto]">
          <span className="text-ink">{p.what}<span className="text-muted"> · {p.fg} on {p.bg}</span></span>
          <span className="flex flex-col text-ink-2 sm:items-end">
            <span>L <Score x={p.light} choice={p.choiceTheme === "light"} /></span>
            <span>D <Score x={p.dark} choice={p.choiceTheme === "dark"} /></span>
          </span>
        </li>
      ))}
    </ul>
  );
}

type Group = Job & { roles: ColorRole[] };
type Pages = { light: string; dark: string };

function GroupHead({ g }: { g: Group }) {
  return (
    <div>
      <h4 className="type-box-title text-doc-ink">{g.title} <span className="font-sans text-[14px] font-normal text-muted">{g.roles.length}</span></h4>
      <p className="mt-1 text-ink-2">{g.purpose}</p>
    </div>
  );
}

// ---------- 1. By job ----------

function ByJob({ groups, page, pairsOf }: { groups: Group[]; page: Pages; pairsOf: (n: string) => PairRow[] }) {
  return (
    <div className="space-y-10">
      {groups.map((g) => (
        <section key={g.id} className="space-y-4">
          <GroupHead g={g} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {g.roles.map((r) => {
              const ps = pairsOf(r.name);
              return (
                <div key={r.name} className="overflow-hidden rounded-note border border-card-edge bg-surface">
                  <div className="grid h-24 grid-cols-2" aria-hidden>
                    <div style={{ background: paint(r.light, page.light) }} />
                    <div style={{ background: paint(r.dark, page.dark) }} />
                  </div>
                  <div className="space-y-2 p-3.5">
                    <Code>{r.name}</Code>
                    <div className="grid grid-cols-2 gap-2 type-small leading-snug text-ink-2">
                      <span>Light<br />{r.lightHex}<br /><span className="text-muted">{r.light.replace("oklch", "")}</span></span>
                      <span>Dark<br />{r.darkHex}<br /><span className="text-muted">{r.dark.replace("oklch", "")}</span></span>
                    </div>
                    <Uses r={r} />
                    {ps.length > 0 ? (
                      <details className="group">
                        <summary className="cursor-pointer type-small font-medium text-ink marker:text-muted">
                          {ps.length} pair{ps.length > 1 ? "s" : ""}
                          {ps.some((p) => (p.choiceTheme === "light" && p.light.choice) || (p.choiceTheme === "dark" && p.dark.choice)) ? " · Adi's choice" : ""}
                        </summary>
                        <div className="mt-1"><PairList pairs={ps} /></div>
                      </details>
                    ) : (
                      <p className="type-small text-muted">No checked pair</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

// ---------- 2. Two columns ----------

function TwoColumns({ groups, page, pairsOf }: { groups: Group[]; page: Pages; pairsOf: (n: string) => PairRow[] }) {
  const cell = (r: ColorRole, t: Theme) => {
    const ps = pairsOf(r.name);
    const value = t === "light" ? r.light : r.dark;
    const hexv = t === "light" ? r.lightHex : r.darkHex;
    return (
      <div className={`ds-${t} min-w-0 bg-page p-3 text-ink`}>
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
            <div className="hidden grid-cols-[220px_minmax(0,1fr)_minmax(0,1fr)] border-b border-line bg-surface md:grid">
              <div className="px-3 py-2"><Eyebrow>Role</Eyebrow></div>
              <div className="px-3 py-2"><Eyebrow>Light</Eyebrow></div>
              <div className="px-3 py-2"><Eyebrow>Dark</Eyebrow></div>
            </div>
            {g.roles.map((r) => (
              <div key={r.name} className="grid grid-cols-2 border-b border-line last:border-b-0 md:grid-cols-[220px_minmax(0,1fr)_minmax(0,1fr)]">
                <div className="col-span-2 space-y-1 bg-surface px-3 py-2 md:col-span-1 md:py-3">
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

// ---------- 3. Contrast first ----------

const CONTRACT = /^(doc-|mark-ink|link)/;

function Specimen({ p, t }: { p: PairRow; t: Theme }) {
  const x = t === "light" ? p.light : p.dark;
  const serif = CONTRACT.test(p.fg);
  return (
    <div className="flex h-20 items-center gap-3 rounded-[12px] border border-card-edge px-4" style={{ background: x.bg, color: x.fg }}>
      {p.kind === "nontext" ? (
        <>
          <svg aria-hidden viewBox="0 0 24 24" width="22" height="22"><circle cx="12" cy="12" r="10" fill="currentColor" /></svg>
          <span className="h-[3px] w-12 rounded-full" style={{ background: x.fg }} />
          <span className="size-5 rounded-full border-2" style={{ borderColor: x.fg }} />
        </>
      ) : (
        <span className={serif ? "type-clause" : "text-[15px] font-medium"} style={{ color: x.fg }}>
          {p.kind === "small" ? <span className="type-small">Small text 11–12px</span> : serif ? "Shall renew for 24 months" : "Send to counsel"}
        </span>
      )}
    </div>
  );
}

function ContrastFirst({ pairs, roles, groups, page }: { pairs: PairRow[]; roles: ColorRole[]; groups: Group[]; page: Pages }) {
  const jobOfRole = new Map(roles.map((r) => [r.name, r.job]));
  const byJob = groups
    .map((g) => ({ ...g, pairs: pairs.filter((p) => (jobOfRole.get(p.fg) ?? "other") === g.id) }))
    .filter((g) => g.pairs.length);
  return (
    <div className="space-y-10">
      {byJob.map((g) => (
        <section key={g.id} className="space-y-4">
          <div>
            <h4 className="type-box-title text-doc-ink">{g.title} <span className="font-sans text-[14px] font-normal text-muted">{g.pairs.length} pairs</span></h4>
            <p className="mt-1 text-ink-2">{g.purpose}</p>
          </div>
          <div className="grid gap-3 lg:grid-cols-2">
            {g.pairs.map((p) => (
              <div key={p.what} className="rounded-note border border-card-edge bg-surface p-3.5">
                <div className="grid grid-cols-2 gap-2">
                  <Specimen p={p} t="light" />
                  <Specimen p={p} t="dark" />
                </div>
                <p className="mt-3 font-medium text-ink">{p.what}</p>
                <p className="type-small text-muted"><Code>{p.fg}</Code> on <Code>{p.bg}</Code> · {p.kind === "nontext" ? "graphic, 3:1 and Lc 30" : "text, 4.5:1 and Lc 75"}</p>
                <div className="mt-2 grid grid-cols-2 gap-2 type-small text-ink-2">
                  <span>Light <Score x={p.light} choice={p.choiceTheme === "light"} /></span>
                  <span>Dark <Score x={p.dark} choice={p.choiceTheme === "dark"} /></span>
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
      <section className="space-y-3">
        <div>
          <h4 className="type-box-title text-doc-ink">Every role <span className="font-sans text-[14px] font-normal text-muted">{roles.length}</span></h4>
          <p className="mt-1 text-ink-2">The values behind the pairs above, by job.</p>
        </div>
        <div className="divide-y divide-line overflow-hidden rounded-note border border-card-edge bg-surface">
          {groups.flatMap((g) => g.roles).map((r) => (
            <div key={r.name} className="grid items-center gap-2 px-3 py-2 sm:grid-cols-[200px_auto_minmax(0,1fr)]">
              <Code>{r.name}</Code>
              <span className="flex items-center gap-2">
                <span className="size-6 rounded-[6px] border border-card-edge" style={{ background: paint(r.light, page.light) }} />
                <span className="size-6 rounded-[6px] border border-card-edge" style={{ background: paint(r.dark, page.dark) }} />
                <span className="type-small tabular-nums text-ink-2">{r.lightHex} · {r.darkHex}</span>
              </span>
              <Uses r={r} />
            </div>
          ))}
        </div>
      </section>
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
