// Prototype only (/proto/columns, Dec 21): Margin's desktop columns (1280 and up). Four variants, each a set of CSS
// rules keyed to html[data-cols="…"] on the review's own document (the frame's <html>), overriding Margin's grid in the
// header and the page alike; nothing in app/review or globals.css changes, and every rule sits inside a min-width 1280
// media query, so tablet and phones are untouched. Also how the harness measures a variant. Never merged to main:
// delete app/proto/columns before the next merge of refine.

export type VariantId = "today" | "give" | "fill" | "band";

/** A variant's numbers, in px. The sidebar is clamp(sideMin, track − gapSide, sideMax), the notes clamp(notesMin, track −
 *  gapNotes, notesMax); the side tracks are equal, so the contract is centred. */
export interface Params {
  pad: number;
  gapSide: number;
  gapNotes: number;
  sideMin: number;
  sideMax: number;
  notesMin: number;
  notesMax: number;
  contract: number;
  /** "gaps": the outer margins stay equal and the narrower side's spare width goes into its gap to the contract.
   *  "margins": both columns hug the contract at their gaps, and the spare width goes to that side's outer margin. */
  spare: "gaps" | "margins";
  /** Tighter band only: from this width up, today's layout. */
  bandEnd: number;
}

export interface Slider {
  label: string;
  min: number;
  max: number;
  step?: number;
  get: (p: Params) => number;
  set: (p: Params, v: number) => Params;
}

const one = (k: keyof Params) => ({ get: (p: Params) => p[k] as number, set: (p: Params, v: number) => ({ ...p, [k]: v }) });

export interface Variant {
  id: VariantId;
  name: string;
  axis: string;
  start: Params;
  sliders: Slider[];
}

const BASE: Params = { pad: 24, gapSide: 36, gapNotes: 40, sideMin: 232, sideMax: 232, notesMin: 336, notesMax: 352, contract: 624, spare: "gaps", bandEnd: 1440 };

export const VARIANTS: Variant[] = [
  {
    id: "today",
    name: "Today",
    axis: "Unchanged: the baseline",
    start: BASE,
    sliders: [],
  },
  {
    id: "give",
    name: "Contract gives way",
    axis: "The contract narrows; the side tracks hold at their floor",
    start: { ...BASE, sideMin: 232, sideMax: 320, notesMin: 336, notesMax: 352 },
    sliders: [
      { label: "Contract, at most", min: 480, max: 720, step: 4, ...one("contract") },
      { label: "Sidebar floor", min: 180, max: 300, ...one("sideMin") },
      { label: "Sidebar ceiling", min: 232, max: 400, ...one("sideMax") },
      { label: "Notes floor", min: 280, max: 360, ...one("notesMin") },
      { label: "Notes ceiling", min: 300, max: 440, ...one("notesMax") },
      { label: "Gap, sidebar to contract", min: 16, max: 64, ...one("gapSide") },
      { label: "Gap, contract to notes", min: 16, max: 64, ...one("gapNotes") },
      { label: "Page padding", min: 8, max: 64, ...one("pad") },
    ],
  },
  {
    id: "fill",
    name: "Side columns fill",
    axis: "The contract holds; the sidebar and notes stretch between a floor and a ceiling",
    start: { ...BASE, sideMin: 220, sideMax: 320, notesMin: 300, notesMax: 420 },
    sliders: [
      { label: "Contract", min: 480, max: 720, step: 4, ...one("contract") },
      { label: "Sidebar floor", min: 160, max: 300, ...one("sideMin") },
      { label: "Sidebar ceiling", min: 220, max: 420, ...one("sideMax") },
      { label: "Notes floor", min: 240, max: 360, ...one("notesMin") },
      { label: "Notes ceiling", min: 300, max: 480, ...one("notesMax") },
      { label: "Gap, sidebar to contract", min: 16, max: 64, ...one("gapSide") },
      { label: "Gap, contract to notes", min: 16, max: 64, ...one("gapNotes") },
      { label: "Page padding", min: 8, max: 64, ...one("pad") },
    ],
  },
  {
    id: "band",
    name: "Tighter band",
    axis: "A compact desktop from 1280 to 1439; today's layout above",
    start: { ...BASE, pad: 16, gapSide: 24, gapNotes: 28, sideMin: 232, sideMax: 232, notesMin: 320, notesMax: 320 },
    sliders: [
      { label: "Contract, at most", min: 480, max: 720, step: 4, ...one("contract") },
      { label: "Sidebar", min: 180, max: 300, get: (p) => p.sideMin, set: (p, v) => ({ ...p, sideMin: v, sideMax: v }) },
      { label: "Notes", min: 260, max: 360, get: (p) => p.notesMin, set: (p, v) => ({ ...p, notesMin: v, notesMax: v }) },
      { label: "Gap, sidebar to contract", min: 12, max: 56, ...one("gapSide") },
      { label: "Gap, contract to notes", min: 12, max: 56, ...one("gapNotes") },
      { label: "Page padding", min: 8, max: 48, ...one("pad") },
      { label: "Band ends at", min: 1366, max: 1600, step: 2, ...one("bandEnd") },
    ],
  },
];

export const byId = (id: VariantId) => VARIANTS.find((v) => v.id === id)!;

// Margin's grid (MARGIN_GRID), the sidebar's cell (SIDE_CELL) and the notes' cell (NOTES_CELL) in shared.tsx, by the
// class each alone carries: the header's row and the page's row both match, so the header follows the columns.
const GRID = '[class*="xl:grid-cols-[minmax(calc(var(--col-side)"]';
const SIDE = '[class~="xl:mr-(--col-gap-side)"]';
const NOTES = '[class~="xl:ml-(--col-gap-notes)"]';

/** The side tracks' floor: Contract gives way and Tighter band keep each track wide enough for its column and gap, so
 *  the contract narrows instead; Side columns fill lets the tracks shrink (and the columns hit their floors). */
export function trackFloor(id: VariantId, p: Params) {
  return id === "fill" ? 0 : Math.max(p.sideMin + p.gapSide, p.notesMin + p.gapNotes);
}

function rules(id: VariantId, p: Params) {
  const h = `html[data-cols="${id}"]`;
  const x = `clamp(${p.sideMin}px, 100% - ${p.gapSide}px, ${p.sideMax}px)`;
  const y = `clamp(${p.notesMin}px, 100% - ${p.gapNotes}px, ${p.notesMax}px)`;
  // Inside a grid item, 100% (its width and its margins) is its grid area, the track.
  const off = `calc(100% - max(${x} + ${p.gapSide}px, ${y} + ${p.gapNotes}px))`;
  const t = `${trackFloor(id, p)}px`;
  const side =
    p.spare === "gaps"
      ? `justify-self: start; width: ${x}; margin-left: ${off}; margin-right: 0;`
      : `justify-self: end; width: ${x}; margin-right: ${p.gapSide}px; margin-left: 0;`;
  const notes =
    p.spare === "gaps"
      ? `justify-self: end; width: ${y}; margin-right: ${off}; margin-left: 0;`
      : `justify-self: start; width: ${y}; margin-left: ${p.gapNotes}px; margin-right: 0;`;
  const media = id === "band" ? `(min-width: 1280px) and (max-width: ${p.bandEnd - 0.02}px)` : "(min-width: 1280px)";
  return `@media ${media} {
  ${h} ${GRID} { padding-inline: ${p.pad}px; grid-template-columns: minmax(${t}, 1fr) minmax(0, ${p.contract}px) minmax(${t}, 1fr); }
  ${h} ${SIDE} { ${side} }
  ${h} ${NOTES} { ${notes} }
}`;
}

/** Every variant's rules, each keyed to its own data-cols, for one <style> in the frame. Today has none. */
export function variantCss(params: Record<VariantId, Params>) {
  return VARIANTS.filter((v) => v.id !== "today")
    .map((v) => rules(v.id, params[v.id]))
    .join("\n");
}

/** Puts the rules in the review's document and picks the variant and theme on its <html> (never kept). */
export function applyTo(doc: Document, id: VariantId, params: Record<VariantId, Params>, theme: "light" | "dark") {
  let s = doc.getElementById("proto-columns") as HTMLStyleElement | null;
  if (!s) {
    s = doc.createElement("style");
    s.id = "proto-columns";
    doc.head.append(s);
  }
  const css = variantCss(params);
  if (s.textContent !== css) s.textContent = css;
  doc.documentElement.dataset.cols = id;
  doc.documentElement.dataset.theme = theme;
}

export interface Measure {
  /** The frame's width, and the page area's (less a scrollbar, where there is one). */
  win: number;
  area: number;
  left: number;
  right: number;
  /** The contract's centre less the page area's (and less the window's, which differs only by a scrollbar). */
  offset: number;
  offsetWin: number;
  side: number;
  contract: number;
  notes: number;
  gapSide: number;
  gapNotes: number;
  /** Characters a line in the contract's full lines (not a paragraph's last), the average and the longest. */
  cpl: number | null;
  cplMax: number | null;
  drummond: boolean;
  /** The header's lockup's left edge less the sidebar's, the switch's right edge less the notes'. */
  lockup: number | null;
  switchEdge: number | null;
  /** The open note: inside the notes' column and the window, its decision buttons unclipped. */
  noteFits: boolean | null;
  overlap: boolean;
  clipped: boolean;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Characters a line, from the first contract paragraphs of three lines or more: each character's box, grouped by top. */
function charsPerLine(doc: Document, root: HTMLElement) {
  const full: number[] = [];
  const range = doc.createRange();
  const paras = [...root.querySelectorAll<HTMLElement>("[data-clause-text] [data-at]")];
  for (const p of paras) {
    const lines: number[] = [];
    let top: number | null = null;
    let n = 0;
    const walk = doc.createTreeWalker(p, NodeFilter.SHOW_TEXT);
    for (let t = walk.nextNode() as Text | null; t; t = walk.nextNode() as Text | null) {
      for (let i = 0; i < t.data.length; i++) {
        range.setStart(t, i);
        range.setEnd(t, i + 1);
        const r = range.getClientRects()[0];
        if (!r || r.width === 0) continue;
        if (top === null || Math.abs(r.top - top) > r.height / 2) {
          if (top !== null) lines.push(n);
          top = r.top;
          n = 0;
        }
        n++;
      }
    }
    if (n) lines.push(n);
    if (lines.length >= 3) full.push(...lines.slice(0, -1));
    if (full.length >= 24) break;
  }
  if (!full.length) return { cpl: null, cplMax: null };
  return { cpl: Math.round(full.reduce((a, b) => a + b, 0) / full.length), cplMax: Math.max(...full) };
}

export function measure(doc: Document, withCpl = true): Measure | null {
  const win = doc.defaultView;
  const main = doc.querySelector("main");
  const grids = [...doc.querySelectorAll<HTMLElement>(GRID)];
  const grid = grids.find((g) => g.querySelector("nav"));
  const nav = grid?.querySelector<HTMLElement>("nav");
  if (!win || !main || !grid || !nav || grid.children.length < 3) return null;
  const a = main.getBoundingClientRect();
  const area = { left: a.left + main.clientLeft, right: a.left + main.clientLeft + main.clientWidth };
  const s = nav.getBoundingClientRect();
  const c = (grid.children[1] as HTMLElement).getBoundingClientRect();
  const n = (grid.children[2] as HTMLElement).getBoundingClientRect();
  const header = grids.find((g) => g !== grid);
  const lockup = header?.querySelector<HTMLElement>('a[href="/"]')?.getBoundingClientRect();
  const sw = header?.querySelector<HTMLElement>(NOTES)?.getBoundingClientRect();
  // The notes: none over another, the open one inside its column and the window, its buttons' labels unclipped.
  const notes = [...grid.querySelectorAll<HTMLElement>("[data-note] > *")].map((e) => e.getBoundingClientRect()).sort((x, y) => x.top - y.top);
  const overlap = notes.some((r, i) => i > 0 && r.top < notes[i - 1].bottom - 0.5);
  const open = grid.querySelector<HTMLElement>("[data-note] > div");
  let noteFits: boolean | null = null;
  if (open) {
    const o = open.getBoundingClientRect();
    const buttons = [...open.querySelectorAll<HTMLElement>("[data-note-bar] button")];
    noteFits =
      o.left >= n.left - 0.5 && o.right <= n.right + 0.5 && o.right <= area.right + 0.5 &&
      buttons.every((b) => b.scrollWidth <= b.clientWidth + 1 && b.getBoundingClientRect().right <= o.right + 0.5);
  }
  const drummond = [...doc.fonts].some((f) => f.family.replace(/["']/g, "") === "drummond-variable" && f.status === "loaded");
  const { cpl, cplMax } = withCpl ? charsPerLine(doc, grid.children[1] as HTMLElement) : { cpl: null, cplMax: null };
  return {
    win: win.innerWidth,
    area: r1(area.right - area.left),
    left: r1(s.left - area.left),
    right: r1(area.right - n.right),
    offset: r1((c.left + c.right) / 2 - (area.left + area.right) / 2),
    offsetWin: r1((c.left + c.right) / 2 - win.innerWidth / 2),
    side: r1(s.width),
    contract: r1(c.width),
    notes: r1(n.width),
    gapSide: r1(c.left - s.right),
    gapNotes: r1(n.left - c.right),
    cpl,
    cplMax,
    drummond,
    lockup: lockup ? r1(lockup.left - s.left) : null,
    switchEdge: sw ? r1(sw.right - n.right) : null,
    noteFits,
    overlap,
    clipped: s.left < area.left - 0.5 || n.right > area.right + 0.5,
  };
}

/** The checks the brief asks of every variant, each true when it holds. */
export function checks(m: Measure) {
  return {
    centred: Math.abs(m.offset) < 0.5,
    // Equal, and neither below zero (a column past the window's edge is clipped, however equal the two are).
    equal: Math.abs(m.left - m.right) < 0.5 && m.left >= 0 && m.right >= 0,
    fits: m.noteFits !== false && !m.overlap && !m.clipped,
    header: m.lockup !== null && m.switchEdge !== null && Math.abs(m.lockup) < 0.5 && Math.abs(m.switchEdge) < 0.5,
  };
}
