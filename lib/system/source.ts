// The design system's facts, read from the code that defines them, so /system (app/system/) and DESIGN.md can't drift
// from the app: every color role in both themes (app/globals.css), its pairs' contrast (lib/color/roles.ts, the same
// numbers `npm run color-report` prints), every type, spacing and size variable with the comment above it, the type
// utilities, the shadows and radii, where each color role is used in the app's components, and the motion the app
// declares. Server only (it reads files); called at build time by the static /system page.

import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { checkRoles, parseThemes, reportDividers, PAIRS, TARGET, type Kind, type Roles } from "../color/roles.ts";
import { hex, toSrgb, type Lch } from "../color/oklch.ts";

const ROOT = process.cwd();
const read = (p: string) => readFileSync(join(/*turbopackIgnore: true*/ ROOT, p), "utf8");

export const CSS_PATH = "app/globals.css";

/** The CSS between `start` and its matching closing brace. */
function blockAfter(css: string, start: string, from = 0) {
  const i = css.indexOf(start, from);
  if (i < 0) throw new Error(`No ${start} in ${CSS_PATH}`);
  const open = css.indexOf("{", i);
  let depth = 0;
  for (let j = open; j < css.length; j++) {
    if (css[j] === "{") depth++;
    else if (css[j] === "}" && --depth === 0) return css.slice(open + 1, j);
  }
  throw new Error(`Unclosed ${start}`);
}

const clean = (c: string) => c.replace(/^\/\*+|\*+\/$/g, "").replace(/\s+/g, " ").trim();

export interface Decl {
  name: string;
  value: string;
  /** The comment above the declaration (or above its group), as written in the CSS. */
  note: string;
}

/** Every `--name: value;` in a block, in order, each with the nearest comment above it. */
function declarations(block: string, prefix = "--"): Decl[] {
  const out: Decl[] = [];
  let note = "";
  const re = /\/\*[\s\S]*?\*\/|(--[a-z0-9-]+)\s*:\s*([^;]+);/g;
  for (const m of block.matchAll(re)) {
    if (m[0].startsWith("/*")) note = clean(m[0]);
    else if (m[1].startsWith(prefix)) out.push({ name: m[1], value: m[2].trim().replace(/\s+/g, " "), note });
  }
  return out;
}

const lchString = (x: Lch) => `oklch(${x.l} ${x.c} ${x.h}${x.a !== undefined ? ` / ${x.a}` : ""})`;

// ---------- Color ----------

/** The jobs a color does, for /system's Color section. A role no job lists lands in "other", so a new role always shows. */
export const COLOR_JOBS = [
  { id: "grounds", title: "Grounds", purpose: "What everything sits on: the page, cards and pills, pressed and recessed rows, the phone's contract box and sheet, the scrim.", names: ["page", "surface", "sunken", "inset", "excerpt", "doc-bg", "menu-active-tab", "btn-bg", "sheet-close", "seg-on", "scrim"] },
  { id: "tool-text", title: "The tool's words", purpose: "Everything ClauseCheck says, from primary text to labels, the quote check, the focus ring and the chevrons.", names: ["ink", "ink-2", "muted", "faint", "menu-company", "menu-company-other", "verified", "error", "focus", "chevron"] },
  { id: "contract-text", title: "The contract's words", purpose: "The contract's title, headings, body and § numbers, the cited words and links: a warm brown-black in light, neutral in dark.", names: ["doc-ink", "doc-text", "doc-faint", "mark-ink", "link"] },
  { id: "marks", title: "Cited words", purpose: "The underlines under the open rule's quote (solid) and its other quotes (dotted).", names: ["mark-line", "mark-line-other"] },
  { id: "states", title: "States", purpose: "Each rule state's icon and its word: Flagged and Not found share a red, the two Passed states a green.", names: ["flag-icon", "flag-ink", "notfound-icon", "notfound-ink", "pass-icon", "pass-ink", "depends-icon", "depends-ink"] },
  { id: "decisions", title: "Decisions", purpose: "The suggested button (outlined on a tint), the chosen one (filled in ink) and the others.", names: ["suggest-bg", "suggest-fg", "suggest-hover", "suggest-border", "decided-bg", "decided-fg", "btn-border-note", "btn-border-hover"] },
  { id: "lines", title: "Lines and edges", purpose: "Dividers, hairlines between clauses, card edges and the theme switch's strokes.", names: ["line", "line-2", "hairline", "excerpt-rule", "note-rule", "card-edge", "sheet-edge", "seg-edge", "seg-edge-tab", "seg-stroke"] },
  { id: "brand", title: "Brand and accents", purpose: "The brand orange for the mark, and the picker's blue icon.", names: ["brand", "picker-icon"] },
  { id: "shadows", title: "Shadows", purpose: "The colors inside the shadow roles; transparent in dark.", names: ["card-shadow", "card-shadow-near", "note-shadow", "note-shadow-near", "sheet-shadow", "seg-shadow"] },
] as const;
const jobOf = (name: string) => COLOR_JOBS.find((j) => (j.names as readonly string[]).includes(name))?.id ?? "other";

export interface ColorRole {
  name: string;
  /** Its job (COLOR_JOBS), or "other". */
  job: string;
  /** Its values written as CSS, alpha included. */
  light: string;
  dark: string;
  lightHex: string;
  darkHex: string;
  alpha: boolean;
  note: string;
  darkNote: string;
  /** Where the role is set in the app's components: the utilities and the files. */
  uses: { file: string; tokens: string[] }[];
}

export interface PairRow {
  what: string;
  kind: Kind;
  fg: string;
  bg: string;
  light: { fg: string; bg: string; lc: number; ratio: number; pass: boolean; choice: boolean };
  dark: { fg: string; bg: string; lc: number; ratio: number; pass: boolean; choice: boolean };
  choiceTheme?: "light" | "dark" | "both";
}

const UI_FILES = () => [
  ...readdirSync(join(/*turbopackIgnore: true*/ ROOT, "app/review")).filter((f) => /\.tsx?$/.test(f) && !f.endsWith(".test.ts")).map((f) => `app/review/${f}`),
  "app/page.tsx",
];

const PROPS = "bg|text|border|outline|fill|stroke|decoration|ring|divide|shadow|from|to|via";

function usesOf(name: string, files: { file: string; src: string }[], kind: "color" | "shadow" | "radius") {
  const esc = name.replace(/[-]/g, "\\-");
  const re =
    kind === "color"
      ? new RegExp(`(?:\\b(?:${PROPS})-(?:[trblxy]-)?${esc}(?![\\w-])|var\\(--color-${esc}\\))`, "g")
      : kind === "shadow"
        ? new RegExp(`(?:\\bshadow-${esc}(?![\\w-])|var\\(--shadow-${esc}\\))`, "g")
        : new RegExp(`(?:\\brounded(?:-[a-z]{1,2})?-${esc}(?![\\w-])|var\\(--radius-${esc}\\))`, "g");
  return files
    .map(({ file, src }) => ({ file, tokens: [...new Set([...src.matchAll(re)].map((m) => m[0]))] }))
    .filter((u) => u.tokens.length);
}

export function colorSystem() {
  const css = read(CSS_PATH);
  const { light, dark, mismatch, missing } = parseThemes(css);
  const theme = declarations(blockAfter(css, "\n@theme {"), "--color-");
  const darkDecl = declarations(blockAfter(css, ':root[data-theme="dark"] {'), "--color-");
  const files = UI_FILES().map((file) => ({ file, src: read(file) }));
  const roles: ColorRole[] = theme.map((d) => {
    const name = d.name.slice("--color-".length);
    return {
      name,
      job: jobOf(name),
      light: lchString(light[name]),
      dark: lchString(dark[name]),
      lightHex: hex(toSrgb(light[name])),
      darkHex: hex(toSrgb(dark[name])),
      alpha: light[name].a !== undefined || dark[name].a !== undefined,
      note: d.note,
      darkNote: darkDecl.find((x) => x.name === d.name)?.note ?? "",
      uses: [
        ...usesOf(name, files, "color"),
        // Roles the CSS itself reads: the shadows, the cited underlines, the links, the glass bar.
        ...(css.includes(`var(--color-${name})`) ? [{ file: CSS_PATH, tokens: [`var(--color-${name})`] }] : []),
      ],
    };
  });
  const lc = checkRoles(light, "light"), dc = checkRoles(dark, "dark");
  const pairs: PairRow[] = PAIRS.map((p, i) => ({
    what: p.what,
    kind: p.kind,
    fg: typeof p.fg === "string" ? p.fg : `${p.fg.top} over ${p.fg.under}`,
    bg: typeof p.bg === "string" ? p.bg : `${p.bg.top} over ${p.bg.under}`,
    light: { fg: lc[i].fg, bg: lc[i].bg, lc: lc[i].lc, ratio: lc[i].ratio, pass: lc[i].pass, choice: lc[i].choice },
    dark: { fg: dc[i].fg, bg: dc[i].bg, lc: dc[i].lc, ratio: dc[i].ratio, pass: dc[i].pass, choice: dc[i].choice },
    choiceTheme: p.choice,
  }));
  const decorative = (r: Roles) => reportDividers(r).map((x) => ({ what: x.what, lc: x.lc, ratio: x.ratio }));
  const dl = decorative(light), dd = decorative(dark);
  return {
    roles,
    pairs,
    decorative: dl.map((x, i) => ({ what: x.what, light: x, dark: dd[i] })),
    targets: TARGET,
    mismatch,
    missing,
    /** Scoped copies of both themes for side-by-side panels: `.ds-light` and `.ds-dark` set every role. */
    scopedCss:
      `.ds-light{color-scheme:light;${Object.entries(light).map(([k, v]) => `--color-${k}:${lchString(v)}`).join(";")}}\n` +
      `.ds-dark{color-scheme:dark;${Object.entries(dark).map(([k, v]) => `--color-${k}:${lchString(v)}`).join(";")}}`,
  };
}

// ---------- Type, spacing and sizes ----------

export interface TypeUtility {
  name: string;
  note: string;
  props: { prop: string; value: string; resolved: string }[];
}

/** The type roles (`@utility type-*`) and the other utilities, with every property resolved to its value. */
export function typeSystem() {
  const css = read(CSS_PATH);
  const vars = rootVars(css);
  const byName = new Map(vars.map((v) => [v.name, v.value]));
  const resolve = (v: string, depth = 0): string =>
    depth > 4 ? v : v.replace(/var\((--[a-z0-9-]+)(?:,\s*([^)]+))?\)/g, (_, n, fb) => resolve(byName.get(n) ?? fb ?? n, depth + 1));
  const utilities: TypeUtility[] = [];
  // The comment right above a utility: one comment, never running across another's end.
  const re = /(\/\*(?:(?!\*\/)[\s\S])*\*\/\s*)?@utility ([a-z0-9-]+) \{([\s\S]*?)\n\}/g;
  for (const m of css.matchAll(re)) {
    const props = [...m[3].matchAll(/^\s*([a-z-]+)\s*:\s*([^;]+);/gm)].map((p) => ({ prop: p[1], value: p[2].trim(), resolved: resolve(p[2].trim()) }));
    utilities.push({ name: m[2], note: m[1] ? clean(m[1].trim()) : "", props });
  }
  return { utilities, vars };
}

/** The variables of the `:root` block that holds the type roles and the layout's sizes, and the media blocks that
 *  override some of them (tablet, touch, phone). */
export function rootVars(css = read(CSS_PATH)) {
  const at = css.indexOf("---------- Type roles");
  return declarations(blockAfter(css, ":root {", at));
}

export function overrides(css = read(CSS_PATH)) {
  return [
    { when: "768 to 1279 wide (tablet)", query: "@media (min-width: 768px) and (max-width: 1279px)" },
    { when: "A touch screen (coarse pointer)", query: "@media (pointer: coarse)" },
    { when: "Under 768 wide (phone)", query: "@media (max-width: 767px)" },
  ].map((o) => ({ ...o, decls: declarations(blockAfter(blockAfter(css, o.query), ":root {")) }));
}

/** Shadows and radii from the @theme block, with where they're used. */
export function surfaceSystem() {
  const css = read(CSS_PATH);
  const theme = declarations(blockAfter(css, "\n@theme {"));
  const files = UI_FILES().map((file) => ({ file, src: read(file) }));
  return {
    shadows: theme.filter((d) => d.name.startsWith("--shadow-")).map((d) => ({ ...d, uses: usesOf(d.name.slice(9), files, "shadow") })),
    radii: theme.filter((d) => d.name.startsWith("--radius-")).map((d) => ({ ...d, uses: usesOf(d.name.slice(9), files, "radius") })),
    glass: blockAfter(css, ".app-bar::before {").trim().split(/;\s*/).filter(Boolean),
  };
}

// ---------- Motion ----------

/** Every timing the app declares: Tailwind durations, milliseconds and easings in the components and the CSS. */
export function motionSystem() {
  const out: { file: string; line: number; text: string; found: string[] }[] = [];
  for (const file of [...UI_FILES(), CSS_PATH]) {
    read(file).split("\n").forEach((line, i) => {
      const found = [...line.matchAll(/duration-\d+|\b\d+ms\b|cubic-bezier\([^)]*\)|ease-(?:out|in|in-out)\b|\banimate\(|transition-\[[^\]]+\]/g)].map((m) => m[0]);
      if (found.length) out.push({ file, line: i + 1, text: line.trim().slice(0, 220), found });
    });
  }
  return out;
}

// ---------- Components: their class strings, states, words ----------

/** A `const NAME = "…"` (or template) class string in a component file. */
export function classConst(file: string, name: string) {
  const src = read(file);
  const m = src.match(new RegExp(`const ${name} =\\s*\\n?\\s*([\`"])([\\s\\S]*?)\\1;`));
  if (!m) throw new Error(`No const ${name} in ${file}`);
  return m[2];
}

/** The first className after `anchor` in a component file (a string or a template, ternaries and all). */
export function classAfter(file: string, anchor: string) {
  const src = read(file);
  const at = src.indexOf(anchor);
  if (at < 0) throw new Error(`No ${anchor} in ${file}`);
  const m = src.slice(at).match(/className=\{?([`"])([\s\S]*?)\1\}?/);
  if (!m) throw new Error(`No className after ${anchor} in ${file}`);
  return m[2].replace(/\$\{[\s\S]*?\}/g, (x) => x.replace(/\s+/g, " "));
}

/** A class string's utilities, grouped by the state or width they apply in. */
export function statesOf(cls: string) {
  const tokens = [...new Set(cls.replace(/\$\{|\}|[`"?:]\s|\/\/[^\n]*/g, " ").split(/\s+/).filter((t) => /^[a-z!-]/.test(t) && !/^(?:bar|on|passed|chosen|suggested|size|i|open|here)$/.test(t)))];
  const groups: Record<string, string[]> = {};
  for (const t of tokens) {
    const parts = t.split(":");
    const key = parts.length > 1 ? parts.slice(0, -1).join(":") : "at rest";
    (groups[key] ??= []).push(parts[parts.length - 1]);
  }
  return groups;
}

/** Every aria-label the app writes, with its file. */
export function ariaLabels() {
  const out: { file: string; label: string }[] = [];
  for (const file of UI_FILES()) for (const m of read(file).matchAll(/aria-label=(?:"([^"]+)"|\{`([^`]+)`\})/g)) out.push({ file, label: m[1] ?? m[2] });
  return out;
}

/** The labels the pipeline gives a rule's state (lib/pipeline/run.ts). */
export function pipelineLabels() {
  return [...read("lib/pipeline/run.ts").matchAll(/label = ([`"])([^`"]+)\1;/g)].map((m) => m[2]);
}

/** Each export of app/review/icons.ts with the comment above it. */
export function iconDocs() {
  const src = read("app/review/icons.ts");
  return [...src.matchAll(/(\/\*\*[\s\S]*?\*\/)\s*export const ([A-Z_0-9]+)/g)].map((m) => ({ name: m[2], note: clean(m[1]).replace(/^\* ?/, "").replace(/ \* /g, " ") }));
}

/** Where a utility (a type role, cite-primary…) is used in the app's components. */
export function utilityUses(name: string) {
  const re = new RegExp(`(?<![\\w-])${name.replace(/-/g, "\\-")}(?![\\w-])`);
  return UI_FILES().filter((f) => re.test(read(f)));
}
