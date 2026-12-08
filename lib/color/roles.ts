// The review screen's color roles, read from app/globals.css, and every pair the screen paints with them:
// text on its ground (APCA and WCAG 2) and the marks that carry meaning without words (dots, rings, focus,
// bars). `npm run color-report` prints the table and fails if a pair misses its target or a value is outside
// sRGB. Hue rules (the error red against the status hues) and a color-blindness check of the state dots are
// reported, not enforced: see docs/decisions/2026-12-07-color-paper.md for why they're open.

import { apca, hex, over, toLinear, toSrgb, wcag, type Lch } from "./oklch.ts";

export type Roles = Record<string, Lch>;

/** Every `--color-name: oklch(L C H [/ A]);` in the CSS, by name. Anything else is an error: roles are OKLCH. */
export function parseRoles(css: string): Roles {
  const out: Roles = {};
  for (const m of css.matchAll(/--color-([a-z0-9-]+):\s*([^;]+);/g)) {
    const v = m[2].trim();
    const o = v.match(/^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*(?:\/\s*([\d.]+))?\s*\)$/);
    if (!o) throw new Error(`--color-${m[1]} is not a plain oklch() value: ${v}`);
    out[m[1]] = { l: +o[1], c: +o[2], h: +o[3], ...(o[4] !== undefined ? { a: +o[4] } : {}) };
  }
  return out;
}

export type Kind = "body" | "ui" | "small" | "nontext";
export const TARGET: Record<Kind, { lc: number; ratio: number; label: string }> = {
  body: { lc: 75, ratio: 4.5, label: "contract body, 15px" },
  ui: { lc: 75, ratio: 4.5, label: "14–16px text" },
  small: { lc: 75, ratio: 4.5, label: "11–12px text" },
  nontext: { lc: 30, ratio: 3, label: "dot, ring, bar" },
};

/** A role, or a role laid over another at some opacity (its own alpha if none is given). */
type Paint = string | { top: string; alpha?: number; under: string };

export const PAIRS: { fg: Paint; bg: Paint; what: string; kind: Kind }[] = [
  { fg: "doc-text", bg: "page", what: "Contract body (Margin)", kind: "body" },
  { fg: "doc-text", bg: "doc-bg", what: "Contract body (Queue excerpt, sheet)", kind: "body" },
  { fg: "mark-ink", bg: "mark-strong", what: "Cited words, flagged rule", kind: "body" },
  { fg: "mark-ink", bg: "mark-pass", what: "Cited words, passed rule", kind: "body" },
  { fg: "mark-ink", bg: "mark-depends", what: "Cited words, passed with a dependency", kind: "body" },
  { fg: "mark-ink", bg: "mark", what: "Cited words, other quotes", kind: "body" },
  { fg: "doc-ink", bg: "page", what: "Title, clause headings (Margin)", kind: "ui" },
  { fg: "doc-ink", bg: "doc-bg", what: "Clause headings (Queue, sheet)", kind: "ui" },
  { fg: "doc-faint", bg: "page", what: "§ numbers not cited (Margin)", kind: "ui" },
  { fg: "doc-faint", bg: "doc-bg", what: "§ gutter, neighbouring lines (Queue)", kind: "small" },
  { fg: "ink", bg: "surface", what: "Tool text on notes, cards, header", kind: "ui" },
  { fg: "ink", bg: "page", what: "Tool text on the page", kind: "ui" },
  { fg: "ink", bg: "sunken", what: "Tool text in Explain, decided row", kind: "ui" },
  { fg: "ink-2", bg: "surface", what: "Secondary tool text", kind: "ui" },
  { fg: "ink-2", bg: "sunken", what: "Secondary text in Explain", kind: "ui" },
  { fg: "muted", bg: "surface", what: "Muted text on surfaces", kind: "ui" },
  { fg: "muted", bg: "page", what: "Muted text on the page", kind: "ui" },
  { fg: "muted", bg: "sunken", what: "Muted text in the decided row", kind: "small" },
  { fg: "muted", bg: "doc-bg", what: "Missing documents line (Queue)", kind: "small" },
  { fg: "faint", bg: "page", what: "Eyebrows on the page (11px caps)", kind: "small" },
  { fg: "faint", bg: "sunken", what: "Eyebrows in Explain (11px caps)", kind: "small" },
  { fg: "faint", bg: "doc-bg", what: "Clause refs in the missing documents line", kind: "small" },
  { fg: "muted", bg: { top: "notfound-box", under: "page" }, what: "Not in this contract box", kind: "ui" },
  { fg: "suggest-fg", bg: "suggest-bg", what: "Suggested decision button", kind: "ui" },
  { fg: "decided-fg", bg: "decided-bg", what: "Decided button, chip", kind: "small" },
  { fg: "ink", bg: "btn-bg", what: "Other decision buttons", kind: "ui" },
  { fg: "suggest-chip-ink", bg: "surface", what: "Suggestion chip (Counsel?)", kind: "small" },
  { fg: "required-fg", bg: "required-bg", what: "Required tag", kind: "small" },
  { fg: "flag-ink", bg: "surface", what: "Flagged label", kind: "ui" },
  { fg: "notfound-ink", bg: "surface", what: "Not found label", kind: "ui" },
  { fg: "pass-ink", bg: "surface", what: "Passed label", kind: "ui" },
  { fg: "depends-ink", bg: "surface", what: "Passed, depends label", kind: "ui" },
  { fg: "verified", bg: "surface", what: "Quote check: verified (Margin)", kind: "small" },
  { fg: "verified", bg: "doc-bg", what: "Quote check: verified (Queue)", kind: "small" },
  { fg: "error", bg: "surface", what: "Quote check: unverified", kind: "small" },
  { fg: "error", bg: "doc-bg", what: "Quote check: unverified (Queue)", kind: "small" },
  { fg: "flag", bg: "surface", what: "Flagged dot", kind: "nontext" },
  { fg: "flag", bg: "page", what: "Flagged dot (rule index)", kind: "nontext" },
  { fg: "notfound", bg: "surface", what: "Not found ring", kind: "nontext" },
  { fg: "notfound", bg: "page", what: "Not found ring (rule index)", kind: "nontext" },
  { fg: "pass", bg: "page", what: "Passed dot", kind: "nontext" },
  { fg: "depends", bg: "page", what: "Passed, depends ring", kind: "nontext" },
  { fg: "strip-flag", bg: "page", what: "Undecided flag in Queue's strip", kind: "nontext" },
  { fg: "decided-bg", bg: "page", what: "Decided flag in Queue's strip", kind: "nontext" },
  { fg: "focus", bg: "page", what: "Focus ring on the page", kind: "nontext" },
  { fg: "focus", bg: "surface", what: "Focus ring on a surface", kind: "nontext" },
  { fg: "selected", bg: "page", what: "Open note's edge", kind: "nontext" },
  { fg: "note-flag", bg: "page", what: "Open note's edge, flagged", kind: "nontext" },
  { fg: "conf-low", bg: "surface", what: "Confidence bar, low", kind: "nontext" },
  { fg: "conf-med", bg: "surface", what: "Confidence bar, medium", kind: "nontext" },
  { fg: "conf-high", bg: "surface", what: "Confidence bar, high", kind: "nontext" },
  { fg: "progress", bg: "surface", what: "Header progress", kind: "nontext" },
  { fg: "line-cited", bg: "page", what: "Cited clause's divider (marks the clause)", kind: "nontext" },
];

function role(r: Roles, name: string): Lch {
  const x = r[name];
  if (!x) throw new Error(`No --color-${name} in the roles`);
  return x;
}

export function paint(r: Roles, p: Paint): [number, number, number] {
  if (typeof p === "string") return toSrgb(role(r, p));
  const top = role(r, p.top);
  return over({ ...top, a: p.alpha ?? top.a ?? 1 }, role(r, p.under));
}

export type Check = { what: string; kind: Kind; fg: string; bg: string; lc: number; ratio: number; pass: boolean; apcaPass: boolean; wcagPass: boolean };

/** Engraved dividers, reported and not enforced: they separate, they don't carry meaning on their own (the cited
 *  clause's divider keeps line-cited, enforced above). The light line has to be lighter than its ground to show. */
export const DIVIDER_PAIRS: { fg: string; bg: string; what: string }[] = [
  { fg: "groove-dark", bg: "page", what: "Contract groove, dark line" },
  { fg: "groove-light", bg: "page", what: "Contract groove, light line" },
  { fg: "groove-box-dark", bg: "surface", what: "Box groove, dark line, on the box" },
  { fg: "groove-box-light", bg: "surface", what: "Box groove, light line, on the box" },
  { fg: "groove-box-dark", bg: "groove-box-ground", what: "Box groove, dark line, darker ground" },
  { fg: "groove-box-light", bg: "groove-box-ground", what: "Box groove, light line, darker ground" },
];
/** Text that would sit on the box's darker ground if it's picked: enforced like any text, but only reported until then. */
export const GROUND_PAIRS: { fg: string; bg: string; what: string; kind: Kind }[] = [
  { fg: "ink", bg: "groove-box-ground", what: "Box text on the darker ground", kind: "ui" },
  { fg: "ink-2", bg: "groove-box-ground", what: "Secondary box text, darker ground", kind: "ui" },
  { fg: "muted", bg: "groove-box-ground", what: "Muted box text, darker ground", kind: "ui" },
  { fg: "faint", bg: "groove-box-ground", what: "Box labels (11px caps), darker ground", kind: "small" },
  { fg: "verified", bg: "groove-box-ground", what: "Quote check, darker ground", kind: "small" },
  { fg: "error", bg: "groove-box-ground", what: "Quote check failed, darker ground", kind: "small" },
  { fg: "flag-ink", bg: "groove-box-ground", what: "Flagged label, darker ground", kind: "ui" },
  { fg: "pass-ink", bg: "groove-box-ground", what: "Passed label, darker ground", kind: "ui" },
  { fg: "suggest-chip-ink", bg: "groove-box-ground", what: "Suggestion chip, darker ground", kind: "small" },
];

export function reportDividers(r: Roles) {
  return DIVIDER_PAIRS.map((p) => {
    const f = paint(r, p.fg), b = paint(r, p.bg);
    return { ...p, lc: apca(f, b), ratio: wcag(f, b), dL: role(r, p.fg).l - role(r, p.bg).l };
  });
}

export function reportGround(r: Roles) {
  return GROUND_PAIRS.map((p) => {
    const f = paint(r, p.fg), b = paint(r, p.bg);
    const lc = apca(f, b), ratio = wcag(f, b), t = TARGET[p.kind];
    return { ...p, lc, ratio, pass: Math.abs(lc) >= t.lc && ratio >= t.ratio };
  });
}

export function checkRoles(r: Roles): Check[] {
  return PAIRS.map((p) => {
    const f = paint(r, p.fg), b = paint(r, p.bg);
    const lc = apca(f, b), ratio = wcag(f, b);
    const t = TARGET[p.kind];
    const apcaPass = Math.abs(lc) >= t.lc, wcagPass = ratio >= t.ratio;
    return { what: p.what, kind: p.kind, fg: hex(f), bg: hex(b), lc, ratio, apcaPass, wcagPass, pass: apcaPass && wcagPass };
  });
}

/** Roles outside sRGB by more than rounding: a chroma clamped to the gamut's edge and then written to three
 *  decimals can overshoot by a few ten-thousandths in linear light (mark-strong: 1.0003 red), which is under
 *  one 8-bit step and clips to the same color. */
export function outOfGamut(r: Roles, tolerance = 0.001) {
  return Object.entries(r).filter(([, x]) => toLinear(x).some((v) => v < -tolerance || v > 1 + tolerance)).map(([k]) => k);
}

const STATUSES = ["flag", "notfound", "pass", "depends"] as const;
const hueGap = (a: number, b: number) => {
  const d = Math.abs(a - b) % 360;
  return Math.min(d, 360 - d);
};

/** The error red should never read as a status: report each status hue within 30° of it. */
export function errorHueClash(r: Roles) {
  const e = role(r, "error");
  return STATUSES.map((s) => ({ status: s, gap: hueGap(e.h, role(r, s).h) })).filter((x) => x.gap < 30);
}

// ---------- Color blindness ----------
// Machado, Oliveira & Fernandes (2009), full severity, applied in linear sRGB; distances in OKLab.
const CVD = {
  protanopia: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deuteranopia: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritanopia: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
} as const;

function linearToOklab([r, g, b]: number[]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}

function seen(x: Lch, as: keyof typeof CVD | "typical") {
  const lin = toLinear(x).map((v) => Math.min(Math.max(v, 0), 1));
  if (as === "typical") return linearToOklab(lin);
  const M = CVD[as];
  return linearToOklab([0, 1, 2].map((i) => Math.min(Math.max(M[i * 3] * lin[0] + M[i * 3 + 1] * lin[1] + M[i * 3 + 2] * lin[2], 0), 1)));
}

/** How far apart two roles look (ΔE in OKLab, and the lightness gap alone), for typical vision and three kinds of color blindness. */
export function distinguish(r: Roles, a: string, b: string) {
  return (["typical", "protanopia", "deuteranopia", "tritanopia"] as const).map((as) => {
    const x = seen(role(r, a), as), y = seen(role(r, b), as);
    return { as, dE: Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]), dL: Math.abs(x[0] - y[0]) };
  });
}
