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

/** The CSS between `start` and its matching closing brace. */
function blockAfter(css: string, start: string) {
  const i = css.indexOf(start);
  if (i < 0) throw new Error(`No ${start} in the CSS`);
  let depth = 0;
  for (let j = css.indexOf("{", i); j < css.length; j++) {
    if (css[j] === "{") depth++;
    else if (css[j] === "}" && --depth === 0) return css.slice(css.indexOf("{", i) + 1, j);
  }
  throw new Error(`Unclosed ${start}`);
}
const declarations = (block: string) => [...block.matchAll(/--color-[a-z0-9-]+:\s*[^;]+;/g)].map((m) => m[0].replace(/\s+/g, " "));

/** Both themes from app/globals.css: light is the @theme block; dark is light with the [data-theme="dark"] block
 *  over it. `mismatch` lists what differs between that block and the prefers-color-scheme copy (they must agree),
 *  and `missing` the light roles with no dark value. */
export function parseThemes(css: string) {
  const light = parseRoles(blockAfter(css, "\n@theme {"));
  const darkBlock = blockAfter(css, ':root[data-theme="dark"] {');
  const mediaBlock = blockAfter(css, ':root:not([data-theme="light"]) {');
  const a = declarations(darkBlock), b = declarations(mediaBlock);
  const mismatch = [...a.filter((x) => !b.includes(x)), ...b.filter((x) => !a.includes(x))];
  const darkOnly = parseRoles(darkBlock);
  const missing = Object.keys(light).filter((k) => !(k in darkOnly));
  return { light, dark: { ...light, ...darkOnly } as Roles, mismatch, missing };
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

/** `choice`: a pair Adi chose to keep under its target in that theme ("both": in light and dark). Text must still hold its WCAG ratio (it may sit
 *  under |Lc| 75); a graphic may sit under 3:1. The report prints it as his choice instead of failing. */
export const PAIRS: { fg: Paint; bg: Paint; what: string; kind: Kind; choice?: "dark" | "light" | "both" }[] = [
  { fg: "doc-text", bg: "page", what: "Contract body (Margin)", kind: "body" },
  { fg: "doc-text", bg: "doc-bg", what: "Contract body (Queue excerpt, sheet)", kind: "body" },
  { fg: "mark-ink", bg: "doc-bg", what: "Cited words, underlined (contract)", kind: "body" },
  { fg: "mark-ink", bg: "excerpt", what: "Cited words in the phone note's contract box (excerpt)", kind: "body" },
  { fg: "mark-line", bg: "doc-bg", what: "Cited words' underline (graphic)", kind: "nontext", choice: "light" },
  { fg: "mark-line", bg: "excerpt", what: "Cited words' underline in the phone note's contract box (excerpt)", kind: "nontext", choice: "light" },
  { fg: "link", bg: "doc-bg", what: "Links in the contract (URLs, emails)", kind: "body" },
  { fg: "link", bg: "excerpt", what: "Links in the phone note's contract box (excerpt)", kind: "body", choice: "dark" },
  { fg: "doc-ink", bg: "page", what: "Title, clause headings (Margin)", kind: "ui" },
  { fg: "doc-ink", bg: "doc-bg", what: "Clause headings (Queue, sheet)", kind: "ui" },
  { fg: "doc-faint", bg: "page", what: "§ numbers not cited (Margin)", kind: "ui" },
  { fg: "doc-faint", bg: "doc-bg", what: "§ gutter, neighbouring lines (Queue)", kind: "small" },
  { fg: "doc-text", bg: "sample-page-phone", what: "Landing preview on a phone: body (7px)", kind: "body" },
  { fg: "doc-ink", bg: "sample-page-phone", what: "Landing preview on a phone: title, headings", kind: "ui" },
  { fg: "doc-faint", bg: "sample-page-phone", what: "Landing preview on a phone: § numbers", kind: "small" },
  { fg: "muted", bg: "sample-page-phone", what: "Landing preview on a phone: parties line", kind: "small" },
  { fg: "link", bg: "sample-page-phone", what: "Landing preview on a phone: links", kind: "body" },
  { fg: "ink", bg: "surface", what: "Tool text on notes, cards, header, the handoff dialog's subject and email", kind: "ui" },
  { fg: "alert-fg", bg: "alert-bg", what: "The handoff's info alert: its words", kind: "ui" },
  { fg: "alert-icon", bg: "alert-bg", what: "The handoff's info alert: its icon", kind: "nontext" },
  { fg: "ink", bg: "page", what: "Tool text on the page", kind: "ui" },
  { fg: "ink", bg: "sunken", what: "Tool text in Explain, decided row", kind: "ui" },
  { fg: "ink-2", bg: "surface", what: "Secondary tool text", kind: "ui" },
  { fg: "ink-2", bg: "sunken", what: "Secondary text in Explain", kind: "ui" },
  { fg: "muted", bg: "surface", what: "Muted text on surfaces", kind: "ui" },
  { fg: "muted", bg: "page", what: "Muted text on the page", kind: "ui" },
  { fg: "muted", bg: "sunken", what: "Muted text in the decided row", kind: "small" },
  { fg: "faint", bg: "page", what: "Eyebrows on the page (11px caps)", kind: "small" },
  { fg: "faint", bg: "sunken", what: "Eyebrows in Explain (11px caps)", kind: "small" },
  { fg: "faint", bg: "surface", what: "The phone contract menu's overline, Contracts (11px caps)", kind: "small" },
  { fg: "faint", bg: "excerpt", what: "The phone brief sheet's overline, Counsel brief (11px caps)", kind: "small", choice: "dark" },
  { fg: "doc-ink", bg: "inset", what: "The handoff email's subject, as a title (inset)", kind: "ui" },
  { fg: "ink", bg: "inset", what: "Front box headings (inset); the handoff preview's subject and body", kind: "ui" },
  { fg: "ink-2", bg: "inset", what: "Front box documents and rules (inset)", kind: "ui" },
  { fg: "muted", bg: "inset", what: "Front box clause refs (inset)", kind: "ui" },
  { fg: "doc-text", bg: "excerpt", what: "Contract body in the phone note's contract box (excerpt)", kind: "body" },
  { fg: "doc-ink", bg: "excerpt", what: "Clause heading and § number in the phone note's contract box (excerpt)", kind: "ui" },
  // The failed quote takes the flag's ink (Adi, Dec 12): on the phone box's excerpt ground it's Lc 73.4 in light, 5.34:1.
  { fg: "flag-ink", bg: "excerpt", what: "Failed quote check in the phone note's contract box (excerpt), in the flag's ink", kind: "small", choice: "both" },
  // The phone's contract sheet, on the note's contract box's ground since Dec 11 (Adi's pick, /proto/phone8). In dark
  // the § numbers and links sit just under Lc 75 there (74.4 and 74.5, 10.26:1): his choice.
  { fg: "doc-text", bg: "excerpt", what: "Contract body in the phone's contract sheet (excerpt)", kind: "body" },
  { fg: "doc-ink", bg: "excerpt", what: "Title and clause and section headings in the phone's contract sheet (excerpt)", kind: "body" },
  { fg: "doc-faint", bg: "excerpt", what: "§ numbers in the phone's contract sheet (excerpt)", kind: "body", choice: "dark" },
  { fg: "muted", bg: "excerpt", what: "Parties line in the phone's contract sheet (excerpt)", kind: "ui" },
  { fg: "link", bg: "excerpt", what: "Links in the phone's contract sheet (excerpt)", kind: "body", choice: "dark" },
  { fg: "ink-2", bg: "sheet-close", what: "The phone's contract sheet's close icon on its button", kind: "nontext" },
  { fg: "ink-2", bg: "dialog-btn", what: "The brief dialog's copy and Close icons on their circles", kind: "nontext" },
  { fg: "ink", bg: "dialog-btn-hover", what: "The brief dialog's copy and Close icons on hover, on the hover ground", kind: "nontext" },
  { fg: "ink", bg: "dialog-btn-press", what: "The brief dialog's copy and Close icons pressed with a mouse (ink, as hovered)", kind: "nontext" },
  { fg: "ink-2", bg: "dialog-btn-press", what: "The brief dialog's copy and Close icons pressed by touch (ink-2, no hover)", kind: "nontext" },
  { fg: "picker-icon", bg: "surface", what: "Contract picker's description icon; the handoff pill's inbox_text", kind: "nontext" },
  { fg: "menu-company", bg: "surface", what: "Picker menu's chosen company (tablet and phone)", kind: "ui" },
  { fg: "menu-company", bg: "menu-active-tab", what: "Picker menu's chosen company, highlighted (tablet and phone)", kind: "ui" },
  { fg: "menu-company-other", bg: "surface", what: "Picker menu's other companies (tablet and phone)", kind: "ui" },
  { fg: "menu-company-other", bg: "menu-active-tab", what: "Picker menu's other company, highlighted (tablet and phone)", kind: "ui" },
  { fg: "muted", bg: "menu-active-tab", what: "Picker menu's highlighted title (tablet and phone)", kind: "small", choice: "dark" },
  { fg: "suggest-fg", bg: "suggest-bg", what: "Suggested decision button", kind: "ui" },
  { fg: "suggest-border", bg: "suggest-bg", what: "Suggested button's outline, on its tint", kind: "nontext" },
  { fg: "suggest-border", bg: "surface", what: "Suggested button's outline, on the note or card", kind: "nontext" },
  { fg: "decided-fg", bg: "decided-bg", what: "Decided button, chip; the handoff's Copied (12.5px, 500)", kind: "small" },
  { fg: "tip-error-fg", bg: "tip-error-bg", what: "The handoff's Couldn’t copy tip (12.5px, 500)", kind: "small", choice: "dark" },
  { fg: "ink", bg: "btn-bg", what: "Other decision buttons", kind: "ui" },
  { fg: "chevron", bg: "surface", what: "Chevron on a note (icon, 3:1)", kind: "nontext" },
  { fg: "brand", bg: "surface", what: "Logo mark in the brand orange (graphic, 3:1)", kind: "nontext" },
  { fg: "brand", bg: "page", what: "Loading screen: Dot Grid Ripple's dots in the brand orange (graphic, 3:1)", kind: "nontext" },
  { fg: "muted", bg: "inset", what: "Theme switch icons, on the track", kind: "nontext" },
  { fg: "ink", bg: "seg-on", what: "Theme switch, the chosen icon", kind: "nontext" },
  { fg: "flag-ink", bg: "surface", what: "Flagged label (the open box)", kind: "ui", choice: "dark" },
  { fg: "notfound-ink", bg: "surface", what: "Not found label (the open box)", kind: "ui", choice: "dark" },
  { fg: "pass-ink", bg: "surface", what: "Passed label (the open box)", kind: "ui", choice: "dark" },
  { fg: "depends-ink", bg: "surface", what: "Partially Passed label (the open box)", kind: "ui", choice: "dark" },
  { fg: "verified", bg: "surface", what: "Quote check: verified (Margin)", kind: "small" },
  { fg: "verified", bg: "doc-bg", what: "Quote check: verified (Queue)", kind: "small" },
  { fg: "flag-ink", bg: "surface", what: "Quote check: unverified, in the flag's ink", kind: "small", choice: "dark" },
  { fg: "flag-ink", bg: "doc-bg", what: "Quote check: unverified (Queue), in the flag's ink", kind: "small", choice: "dark" },
  { fg: "flag-icon", bg: "surface", what: "Flagged icon (notes, the box)", kind: "nontext" },
  { fg: "notfound-icon", bg: "surface", what: "Not found icon (notes, the box)", kind: "nontext" },
  { fg: "pass-icon", bg: "surface", what: "Passed icon (notes, the box)", kind: "nontext" },
  { fg: "depends-icon", bg: "surface", what: "Partially Passed icon (notes, the box)", kind: "nontext" },
  { fg: "flag-icon", bg: "page", what: "Flagged icon in Queue's strip", kind: "nontext" },
  { fg: "notfound-icon", bg: "page", what: "Not found icon in Queue's strip", kind: "nontext" },
  { fg: "pass-icon", bg: "page", what: "Passed icon in Queue's strip", kind: "nontext" },
  { fg: "depends-icon", bg: "page", what: "Partially Passed icon in Queue's strip", kind: "nontext" },
  { fg: "decided-bg", bg: "page", what: "Decided flag's icon in Queue's strip", kind: "nontext" },
  { fg: "flag-icon", bg: "surface", what: "Partially Passed icon's dot, Flagged red (notes, the box)", kind: "nontext" },
  { fg: "flag-icon", bg: "page", what: "Partially Passed icon's dot, Flagged red (Queue's strip)", kind: "nontext" },
  { fg: "focus", bg: "page", what: "Focus ring on the page", kind: "nontext" },
  { fg: "focus", bg: "surface", what: "Focus ring on a surface", kind: "nontext" },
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

export type Check = { what: string; kind: Kind; fg: string; bg: string; lc: number; ratio: number; pass: boolean; apcaPass: boolean; wcagPass: boolean; choice: boolean };

/** Lines and grounds that separate without carrying meaning on their own, reported and not held to 3:1: the
 *  hairline between clauses (the cited clause's too, since Dec 8; note-divider in Margin since Dec 13), the card's edge over the
 *  page, and the inset ground against the page. */
export function reportDividers(r: Roles) {
  return [
    { fg: "hairline" as Paint, bg: "page" as Paint, what: "Hairline (/system's section lines)" },
    { fg: "note-divider" as Paint, bg: "doc-bg" as Paint, what: "Hairline between clauses in Margin (note-divider)" },
    { fg: "sample-divider-phone" as Paint, bg: "sample-page-phone" as Paint, what: "Hairline between clauses in the landing preview on a phone" },
    { fg: "sample-page-phone" as Paint, bg: "sample-ground-phone" as Paint, what: "The landing preview's page against its box, on a phone" },
    { fg: "doc-bg" as Paint, bg: "sample-ground" as Paint, what: "The landing preview's page against its box, from 744" },
    { fg: "sample-flap" as Paint, bg: "doc-bg" as Paint, what: "The landing preview's curl flap against its page, from 744" },
    { fg: "sample-flap-phone" as Paint, bg: "sample-page-phone" as Paint, what: "The landing preview's curl flap against its page, on a phone" },
    { fg: { top: "card-edge", under: "page" } as Paint, bg: "page" as Paint, what: "Card edge over the page" },
    { fg: "pill-hover" as Paint, bg: "surface" as Paint, what: "A pill's stroke on hover (closed note, header's picker, Counsel Brief), on the pill" },
    { fg: "pill-hover" as Paint, bg: { top: "card-edge", under: "surface" } as Paint, what: "A pill's stroke on hover, against its stroke at rest (card-edge)" },
    { fg: "inset" as Paint, bg: "page" as Paint, what: "Inset ground against the page" },
    { fg: "excerpt" as Paint, bg: "surface" as Paint, what: "Phone note's contract box against the card" },
    { fg: "excerpt-rule" as Paint, bg: "surface" as Paint, what: "Lines above and below the phone note's contract box, on the card" },
    { fg: "excerpt-rule" as Paint, bg: "excerpt" as Paint, what: "The line under the phone note's contract box, against the box" },
    { fg: "note-rule" as Paint, bg: "excerpt" as Paint, what: "Hairline between clauses in the phone's contract sheet (note-rule, on excerpt)" },
    { fg: "sheet-close" as Paint, bg: "excerpt" as Paint, what: "The phone's contract sheet's close button against the sheet" },
    { fg: "dialog-btn" as Paint, bg: "surface" as Paint, what: "The brief dialog's copy and Close circles against the dialog" },
    { fg: "dialog-btn-hover" as Paint, bg: "dialog-btn" as Paint, what: "The brief dialog's circles hovered, against at rest" },
    { fg: "dialog-btn-press" as Paint, bg: "dialog-btn-hover" as Paint, what: "The brief dialog's circles pressed, against hovered" },
    { fg: "note-rule" as Paint, bg: "surface" as Paint, what: "Phone note's dividers (rows, over the decision bar), on the card" },
    { fg: "note-divider" as Paint, bg: "surface" as Paint, what: "Margin's open note's dividers, on the note" },
    { fg: "btn-border-note" as Paint, bg: "surface" as Paint, what: "The other decision buttons' and the dismissal reasons' stroke, Margin's open note and the phone note (the label names the button)" },
    { fg: "brand" as Paint, bg: "page" as Paint, what: "Brand orange as text (needs 4.5:1, Lc 75)" },
    { fg: "mark-line-other" as Paint, bg: "doc-bg" as Paint, what: "Other quotes' dotted underline (under 3:1 by Adi's choice)" },
    { fg: "inset" as Paint, bg: "page" as Paint, what: "Theme switch track against the header" },
    { fg: "seg-on" as Paint, bg: "inset" as Paint, what: "Theme switch's chosen segment on its track" },
    { fg: { top: "seg-stroke", under: "seg-on" } as Paint, bg: "inset" as Paint, what: "Chosen segment's inward stroke against the track" },
  ].map((p) => {
    const f = paint(r, p.fg), b = paint(r, p.bg);
    return { ...p, lc: apca(f, b), ratio: wcag(f, b) };
  });
}

export function checkRoles(r: Roles, theme: "light" | "dark" = "light"): Check[] {
  return PAIRS.map((p) => {
    const f = paint(r, p.fg), b = paint(r, p.bg);
    const lc = apca(f, b), ratio = wcag(f, b);
    const t = TARGET[p.kind];
    const apcaPass = Math.abs(lc) >= t.lc, wcagPass = ratio >= t.ratio;
    // Adi's choice: under its target on purpose in this theme. Text still has to hold the ratio; a graphic needn't.
    const short = !(apcaPass && wcagPass);
    const choice = (p.choice === theme || p.choice === "both") && short && (p.kind === "nontext" || wcagPass);
    return { what: p.what, kind: p.kind, fg: hex(f), bg: hex(b), lc, ratio, apcaPass, wcagPass, choice, pass: (apcaPass && wcagPass) || choice };
  });
}

/** Roles outside sRGB by more than rounding: a chroma clamped to the gamut's edge and then written to three
 *  decimals can overshoot by a few ten-thousandths in linear light (the Dec 8 yellow highlight: 1.0003 red), which is under
 *  one 8-bit step and clips to the same color. */
export function outOfGamut(r: Roles, tolerance = 0.001) {
  return Object.entries(r).filter(([, x]) => toLinear(x).some((v) => v < -tolerance || v > 1 + tolerance)).map(([k]) => k);
}

const STATUSES = ["flag-icon", "notfound-icon", "pass-icon", "depends-icon"] as const;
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
