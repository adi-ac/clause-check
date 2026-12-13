"use client";
// Margin's note motion (Dec 13, /proto/margin-motion; delete with the proto, or promote the pick): how a collapsed note
// (the pill) opens into the note box and the box closes back into the pill, from 768 wide up. Production runs "today"
// (nothing here does anything: the pill and the box swap in one frame, the notes below jump with them, the chevron
// rotates 180ms on mount and the contract smooth-scrolls). The proto sets another direction through setMarginMotion.
//
// Everything is transform, opacity and clip-path, sampled into keyframes from one progress curve, so every note,
// frame and edge on the screen moves on the same frames and nothing overlaps: the notes' positions (each [data-note]
// wrapper's translateY), the opening box's visible height (a clip on the box, and a copy of its bottom edge, the
// "cap", riding the clip's edge so the card keeps its whole border and shadow at every height), and the closing box
// (React has already swapped it for the pill: its detached node comes back as a ghost over the pill and shrinks).

import { useSyncExternalStore } from "react";
import { reducedMotion, springFrames } from "./motion.ts";

export type MarginMotionMode = "today" | "reveal" | "morph" | "quiet";
export type CurveName = "drawer" | "outQuart" | "outExpo" | "inOutCubic";
export const CURVES: Record<CurveName, { label: string; bezier: [number, number, number, number] }> = {
  drawer: { label: "Drawer (0.32, 0.72, 0, 1)", bezier: [0.32, 0.72, 0, 1] },
  outQuart: { label: "Out quart (0.165, 0.84, 0.44, 1)", bezier: [0.165, 0.84, 0.44, 1] },
  outExpo: { label: "Out expo (0.19, 1, 0.22, 1)", bezier: [0.19, 1, 0.22, 1] },
  inOutCubic: { label: "In-out cubic (0.645, 0.045, 0.355, 1)", bezier: [0.645, 0.045, 0.355, 1] },
};

export interface MarginMotion {
  mode: MarginMotionMode;
  /** Reveal: the tween's durations (ms) and curve. */
  open: number;
  close: number;
  curve: CurveName;
  /** Reveal: the rows fade in this long after the frame starts, over rowsFade. */
  rowsDelay: number;
  rowsFade: number;
  /** Morph: a critically damped spring's response (ms), opening and closing. */
  response: number;
  closeResponse: number;
  /** Quiet: the content's fade in and out, and the notes' settle (ms). */
  quietIn: number;
  quietOut: number;
  settle: number;
  /** The contract's scroll to the opened clause: the browser's smooth scroll (today), or on the note's own timing. */
  scroll: "browser" | "with";
  /** Playback rate of every animation here (0.25 for slow motion); the browser's smooth scroll can't be slowed. */
  rate: number;
}

export const TODAY_MOTION: MarginMotion = {
  mode: "today",
  open: 300,
  close: 220,
  curve: "drawer",
  rowsDelay: 60,
  rowsFade: 180,
  response: 400,
  closeResponse: 320,
  quietIn: 150,
  quietOut: 100,
  settle: 180,
  scroll: "with",
  rate: 1,
};

let state: MarginMotion = { ...TODAY_MOTION };
const subs = new Set<() => void>();
export const getMarginMotion = () => state;
export function setMarginMotion(next: Partial<MarginMotion>) {
  state = { ...state, ...next };
  subs.forEach((f) => f());
  // Slow motion reaches the animations already running.
  if ("rate" in next) for (const a of running) a.playbackRate = state.rate;
}
export function useMarginMotion() {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => state,
    () => TODAY_MOTION,
  );
}

// ---------- Progress curves ----------

/** A cubic-bézier easing as a function of progress (Newton's method, then bisection). */
export function bezier([x1, y1, x2, y2]: [number, number, number, number]) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sy = (t: number) => ((ay * t + by) * t + cy) * t;
  const dx = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) {
      const e = sx(t) - x;
      const d = dx(t);
      if (Math.abs(e) < 1e-6) return sy(t);
      if (Math.abs(d) < 1e-6) break;
      t -= e / d;
    }
    let lo = 0, hi = 1;
    t = x;
    for (let i = 0; i < 30; i++) {
      if (sx(t) < x) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
    }
    return sy(t);
  };
}

/** One progress curve, 0 → 1, sampled once a frame: every keyframe list here is built on its offsets. */
export type Progress = { e: number[]; offsets: number[]; duration: number };
function tween(duration: number, curve: CurveName): Progress {
  const f = bezier(CURVES[curve].bezier);
  const n = Math.max(2, Math.round(duration / (1000 / 60)));
  const offsets = Array.from({ length: n + 1 }, (_, i) => i / n);
  return { e: offsets.map(f), offsets, duration };
}
function spring(response: number): Progress {
  // Normalized: a 1000px move, so the settle threshold (0.5px) is 0.05% of the way.
  const s = springFrames(0, 1000, 0, response, 0)!;
  return { e: s.values.map((v) => v / 1000), offsets: s.offsets, duration: s.duration };
}
/** A sub-span of a curve's time, as its own 0 → 1 (for fades that start late or finish early). */
const span = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / Math.max(1e-6, b - a)));
const lerp = (a: number, b: number, e: number) => a + (b - a) * e;

// ---------- Running animations ----------

const running = new Set<Animation>();
const cleanups = new Set<() => void>();
const idle = new Set<() => void>();
/** Whether any of Margin's note motion is running (placement waits for it: a moving title can't be measured). */
export const marginMotionRunning = () => running.size > 0;
/** Calls `f` once nothing is running. */
export function whenMarginMotionIdle(f: () => void) {
  if (!running.size) f();
  else idle.add(f);
}
function settled(a: Animation) {
  running.delete(a);
  if (running.size) return;
  const fs = [...idle];
  idle.clear();
  fs.forEach((f) => f());
}
let skipUntil = 0;
/** The next change (within 150ms) runs with no motion: the proto's replays use it to set up their starting state. */
export function skipMarginMotion() {
  skipUntil = performance.now() + 150;
}
const skipping = () => performance.now() < skipUntil;
function play(el: Element, frames: Keyframe[], p: { duration: number; offsets?: number[] }, opts: KeyframeAnimationOptions = {}) {
  const kf = p.offsets ? frames.map((f, i) => ({ ...f, offset: p.offsets![i] })) : frames;
  // A ghost or a cap holds its last frame until it's removed, so it can never show its resting self for a frame; the
  // live notes don't (their resting style is the end).
  const fill = el.closest("[data-motion-ghost], [data-motion-cap]") ? "forwards" : "none";
  const a = el.animate(kf, { duration: p.duration, easing: "linear", fill, ...opts });
  a.playbackRate = state.rate;
  running.add(a);
  a.finished.then(
    () => settled(a),
    () => settled(a),
  );
  return a;
}
/** Ends whatever Margin's motion is still running: the ghosts and caps go, and every animation is cancelled. */
export function stopMarginMotion() {
  for (const f of cleanups) f();
  cleanups.clear();
  const all = [...running];
  running.clear();
  for (const a of all) a.cancel();
}

// ---------- The note frames ----------

/** A copy of a note box's edge (its border and corners, nothing inside, no ground or shadow): the cap. It sits on the
 *  box, moved up so its bottom edge is the clip's edge, and draws the bottom edge and corners of a box whose height is
 *  being revealed (the box's own are clipped away); its inside is clear, so the box's content shows to the edge. */
function makeCap(box: HTMLElement, height: number, z: string) {
  const cs = getComputedStyle(box);
  const cap = document.createElement("div");
  cap.setAttribute("aria-hidden", "true");
  cap.dataset.motionCap = "";
  Object.assign(cap.style, {
    position: "absolute",
    left: "0",
    right: "0",
    top: `${box.offsetTop}px`,
    height: `${height}px`,
    borderRadius: `${cs.borderTopLeftRadius} ${cs.borderTopRightRadius} ${cs.borderBottomRightRadius} ${cs.borderBottomLeftRadius}`,
    border: `${cs.borderTopWidth} solid ${cs.borderTopColor}`,
    background: "transparent",
    pointerEvents: "none",
    zIndex: z,
  } satisfies Partial<CSSStyleDeclaration>);
  return cap;
}

/** A note box's corners: top and bottom (the proto can set them apart; today both are --radius-note, 16px). */
function radii(el: HTMLElement) {
  const cs = getComputedStyle(el);
  return { top: parseFloat(cs.borderTopLeftRadius) || 0, bottom: parseFloat(cs.borderBottomLeftRadius) || 0 };
}

/** The frame at visible height v (of H): the box (A) clipped to its top v px, rounded at the bottom like its own
 *  bottom corners, so its content shows right to the edge; the cap (B, on it) moved up by H − v and showing only its
 *  bottom corners' height: the bottom edge and corners, on the clip's own curve. */
function frameAt(v: number, H: number, r: { top: number; bottom: number }) {
  const round = `round ${r.top}px ${r.top}px ${r.bottom}px ${r.bottom}px`;
  // Whole: the box shows all of itself and the cap nothing (it's about to go).
  if (v >= H - 0.5) return { a: `inset(0px 0px 0px 0px ${round})`, b: `inset(${H}px 0px 0px 0px)`, by: "translateY(0px)", whole: true };
  return {
    a: `inset(0px 0px ${H - v}px 0px ${round})`,
    b: `inset(${Math.max(0, H - r.bottom - 1)}px 0px 0px 0px)`,
    by: `translateY(${v - H}px)`,
    whole: false,
  };
}

/** The open note's shadow (shadow-card) as drop-shadows on its wrapper, so it follows the frame's shape as it grows,
 *  and the same with every color transparent, to fade from; null where there's none (dark). */
function dropShadows(boxShadow: string) {
  if (!boxShadow || boxShadow === "none") return null;
  const parts: string[] = [];
  let depth = 0, cur = "";
  for (const ch of boxShadow) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) {
      parts.push(cur);
      cur = "";
    } else cur += ch;
  }
  parts.push(cur);
  const on: string[] = [], off: string[] = [];
  for (const part of parts) {
    if (/\binset\b/.test(part)) continue;
    const lens = part.match(/-?[\d.]+px/g) ?? [];
    const color = part.replace(/-?[\d.]+px/g, "").trim();
    if (lens.length < 3) continue;
    on.push(`drop-shadow(${lens[0]} ${lens[1]} ${lens[2]} ${color})`);
    off.push(`drop-shadow(${lens[0]} ${lens[1]} ${lens[2]} transparent)`);
  }
  return on.length ? { on: on.join(" "), off: off.join(" ") } : null;
}

function rowsOf(box: HTMLElement) {
  const root = box.firstElementChild as HTMLElement | null;
  if (!root) return { head: null, rows: [] as HTMLElement[] };
  const kids = [...root.children] as HTMLElement[];
  return { head: kids.find((k) => k.tagName === "H2") ?? null, rows: kids.filter((k) => k.tagName !== "H2") };
}

function rel(el: Element, to: Element) {
  const a = el.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height };
}

/** Put a detached node back in a note's wrapper as a ghost: on top of what's there, at the box's place, inert. */
function ghost(node: HTMLElement, wrapper: HTMLElement, top: number) {
  node.setAttribute("aria-hidden", "true");
  node.inert = true;
  node.dataset.motionGhost = "";
  Object.assign(node.style, { position: "absolute", left: "0", right: "0", top: `${top}px`, zIndex: "3", pointerEvents: "none", margin: "0" });
  wrapper.appendChild(node);
  return node;
}

export interface NoteChange {
  /** Every note wrapper, its top before and after (px, its translateY). */
  moves: { el: HTMLElement; from: number; to: number }[];
  /** The note that opened: its wrapper, the box now in it, and the pill that was there (detached by React). */
  opened?: { wrapper: HTMLElement; box: HTMLElement; pill: HTMLElement | null; pillH: number };
  /** The note that closed: its wrapper, the pill now in it, and the box that was there (detached), with its height and
   *  how much of it was showing (if a reveal was cut short). */
  closed?: { wrapper: HTMLElement; pill: HTMLElement; box: HTMLElement | null; boxH: number; shown: number };
}

/** Animates one change of the open note in Margin. Called from Margin's placement (margin.tsx), after the new places
 *  are set inline, with where everything was. */
export function runMarginMotion(c: NoteChange) {
  const m = state;
  if (m.mode === "today" || skipping()) return;
  const opening = !!c.opened;
  const reduce = reducedMotion();

  // Reduced motion, in every direction: nothing moves, the new content fades in (150ms in, 100ms out), the old goes.
  if (reduce) {
    const fade = { duration: opening ? 150 : 100 };
    if (c.opened) play(c.opened.box, [{ opacity: 0 }, { opacity: 1 }], fade, { easing: "ease-out" });
    else if (c.closed) play(c.closed.pill, [{ opacity: 0 }, { opacity: 1 }], fade, { easing: "ease-out" });
    return;
  }

  if (m.mode === "quiet") return quiet(c, m);

  // Reveal and Morph share the frame; a switch (one opens while another closes) runs both on the opening's timing,
  // so the notes between them never overlap either; a close alone runs a little quicker.
  const p =
    m.mode === "reveal"
      ? tween(opening ? m.open : m.close, m.curve)
      : spring(opening ? m.response : m.closeResponse);
  const morph = m.mode === "morph";

  // The notes' places, all on the same frames.
  for (const mv of c.moves) {
    if (Math.abs(mv.from - mv.to) < 0.5) continue;
    play(mv.el, p.e.map((e) => ({ transform: `translateY(${lerp(mv.from, mv.to, e)}px)` })), p);
  }

  if (c.opened) {
    const { wrapper, box, pill, pillH } = c.opened;
    const H = box.offsetHeight;
    const r = radii(box);
    const cap = makeCap(box, H, "2");
    wrapper.appendChild(cap);
    const vs = p.e.map((e) => lerp(pillH, H, e));
    const fr = vs.map((v) => frameAt(v, H, r));
    const clip = play(box, fr.map((f) => ({ clipPath: f.a, boxShadow: "none" })), p);
    play(cap, fr.map((f) => ({ clipPath: f.b, transform: f.by, opacity: f.whole ? 0 : 1 })), p);
    // The pill is flat; the open note's shadow comes in over the first 60%, on the wrapper, around the frame as it is
    // (a paint animation, the only one here).
    const ds = dropShadows(getComputedStyle(box).boxShadow);
    if (ds) play(wrapper, [{ filter: ds.off }, { filter: ds.on, offset: 0.6 }, { filter: ds.on }], { duration: p.duration });
    const { head, rows } = rowsOf(box);
    const done = () => cap.remove();
    cleanups.add(done);
    const t = p.offsets;

    if (!morph) {
      // Reveal: the frame unrolls from the pill's height; the pill's label fades out in place over its first 12%,
      // then the box's title and chevron fade in, to 45%, the rows a beat later (rowsDelay, over rowsFade).
      const g = pill ? ghost(pill, wrapper, box.offsetTop) : null;
      if (g) {
        g.style.background = "transparent";
        g.style.borderColor = "transparent";
        play(g, t.map((x) => ({ opacity: 1 - span(x, 0, 0.12) })), p);
      }
      // One after the other, not across each other: the two titles are in different fonts at different places.
      if (head) play(head, t.map((x) => ({ opacity: span(x, 0.12, 0.45) })), p);
      const total = m.rowsDelay + m.rowsFade;
      for (const row of rows)
        play(row, [{ opacity: 0, offset: 0 }, { opacity: 0, offset: m.rowsDelay / Math.max(1, total), easing: "ease-out" }, { opacity: 1, offset: 1 }], { duration: Math.max(1, total) });
      chevron(box, false, p);
      clip.finished.then(() => {
        done();
        g?.remove();
      }, () => g?.remove());
      if (g) cleanups.add(() => g.remove());
    } else {
      // Morph: the pill's label is the box's title: the title travels from the pill's title to its own place, growing
      // from the pill's size (crossfading the two fonts from 8% to 30% of the way), and the chevron travels and turns on the
      // same spring; the pill's state icon fades out; the rows fade in with the frame.
      const g = pill ? ghost(pill, wrapper, box.offsetTop) : null;
      const titleNew = box.querySelector<HTMLElement>("[data-note-line]");
      const titleOld = g?.querySelector<HTMLElement>("[data-note-line]") ?? null;
      if (g) {
        g.style.background = "transparent";
        g.style.borderColor = "transparent";
        const icon = g.firstElementChild as HTMLElement | null;
        if (icon && icon !== titleOld) play(icon, t.map((x) => ({ opacity: 1 - span(x, 0, 0.3) })), p);
        const ch = g.querySelector<HTMLElement>(".chevron");
        if (ch) ch.style.visibility = "hidden";
      }
      if (titleNew && titleOld) titleTravel(titleOld, titleNew, wrapper, p, true);
      chevronTravel(g, box, p, true);
      for (const row of rows) play(row, t.map((x) => ({ opacity: span(x, 0.1, 0.6) })), p);
      clip.finished.then(() => {
        done();
        g?.remove();
      }, () => g?.remove());
      if (g) cleanups.add(() => g.remove());
    }
  }

  if (c.closed && c.closed.box) {
    const { wrapper, pill, boxH, shown } = c.closed;
    const H = boxH;
    const g = ghost(c.closed.box, wrapper, pill.offsetTop);
    g.style.height = `${H}px`;
    const r = radii(g);
    const pillH = pill.offsetHeight;
    const ds = dropShadows(getComputedStyle(g).boxShadow);
    g.style.boxShadow = "none";
    const cap = makeCap(g, H, "4");
    wrapper.appendChild(cap);
    const vs = p.e.map((e) => lerp(shown, pillH, e));
    const fr = vs.map((v) => frameAt(v, H, r));
    const t = p.offsets;
    // The ghost and its cap leave together over the last 30%, uncovering the pill underneath (already in place), and
    // the shadow (on the wrapper, around the frame) goes with them.
    const out = (x: number) => 1 - span(x, 0.7, 1);
    play(g, fr.map((f, i) => ({ clipPath: f.a, opacity: out(t[i]) })), p);
    play(cap, fr.map((f, i) => ({ clipPath: f.b, transform: f.by, opacity: out(t[i]) })), p);
    if (ds) play(wrapper, [{ filter: ds.on }, { filter: ds.on, offset: 0.7 }, { filter: ds.off }], { duration: p.duration });
    const { head, rows } = rowsOf(g);
    for (const row of rows) play(row, t.map((x) => ({ opacity: 1 - span(x, 0, 0.35) })), p);
    if (!morph) {
      if (head) play(head, t.map((x) => ({ opacity: 1 - span(x, 0.4, 0.7) })), p);
      chevron(g, true, p);
    } else {
      const titleOld = g.querySelector<HTMLElement>("[data-note-line]");
      const titleNew = pill.querySelector<HTMLElement>("[data-note-line]");
      if (titleOld && titleNew) titleTravel(titleOld, titleNew, wrapper, p, false);
      chevronTravel(pill, g, p, false);
    }
    const done = () => {
      g.remove();
      cap.remove();
    };
    cleanups.add(done);
    play(pill, [{ opacity: 1 }, { opacity: 1 }], p).finished.then(done, done);
  }
}

/** Reveal's chevron: turns on the frame's own timing (the CSS 180ms turn is off in the proto's other directions). */
function chevron(box: HTMLElement, closing: boolean, p: Progress) {
  const ch = box.querySelector<HTMLElement>(".chevron");
  if (!ch) return;
  play(ch, p.e.map((e) => ({ transform: `rotate(${closing ? 180 * (1 - e) : 180 * e}deg)` })), p);
}

/** Morph's title: the old title moves to the new one's place and size while fading out (8% to 30% of the way opening,
 *  55% to 80% closing); the new one comes from the old one's place and size while fading in. Both scale from their top
 *  left. */
function titleTravel(oldT: HTMLElement, newT: HTMLElement, wrapper: HTMLElement, p: Progress, opening: boolean) {
  const a = rel(oldT, wrapper);
  const b = rel(newT, wrapper);
  const fsA = parseFloat(getComputedStyle(oldT).fontSize) || 14;
  const fsB = parseFloat(getComputedStyle(newT).fontSize) || 14;
  const k = fsA / fsB; // the new title's scale at the start
  const t = p.offsets;
  // Line centers meet, so the first line stays on the clause's line as it grows.
  const lineA = firstLineMid(oldT, wrapper) ?? a.y + a.h / 2;
  const lineB = firstLineMid(newT, wrapper) ?? b.y + Math.min(b.h, fsB * 1.4) / 2;
  // Short, so the two fonts cross over only briefly (they read as double text while both show).
  const fadeIn = (x: number) => (opening ? span(x, 0.08, 0.3) : span(x, 0.55, 0.8));
  play(
    newT,
    p.e.map((e, i) => {
      const s = lerp(k, 1, e);
      const dy = lerp(lineA - (lineB - b.y) * k, b.y, e) - b.y;
      return { transformOrigin: "0 0", transform: `translate(${lerp(a.x - b.x, 0, e)}px, ${dy}px) scale(${s})`, opacity: fadeIn(t[i]) };
    }),
    p,
  );
  play(
    oldT,
    p.e.map((e, i) => {
      const s = lerp(1, 1 / k, e);
      const dy = lerp(a.y, lineB - (lineA - a.y) / k, e) - a.y;
      return { transformOrigin: "0 0", transform: `translate(${lerp(0, b.x - a.x, e)}px, ${dy}px) scale(${s})`, opacity: 1 - fadeIn(t[i]) };
    }),
    p,
  );
}

/** The middle of an element's first line of text, relative to `to`'s top (a one-character range's box). */
function firstLineMid(el: HTMLElement, to: Element) {
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode() as Text | null; n; n = walk.nextNode() as Text | null) {
    const i = n.data.search(/\S/);
    if (i < 0) continue;
    const range = document.createRange();
    range.setStart(n, i);
    range.setEnd(n, i + 1);
    const r = range.getClientRects()[0] ?? range.getBoundingClientRect();
    return r.top + r.height / 2 - to.getBoundingClientRect().top;
  }
  return null;
}

/** Morph's chevron: the box's travels from the pill's chevron to its own and turns 0 → 180° (opening), or the ghost's
 *  travels to the pill's and turns back (closing); the other one stays hidden until the end. */
function chevronTravel(pillEl: HTMLElement | null, box: HTMLElement, p: Progress, opening: boolean) {
  const inBox = box.querySelector<HTMLElement>(".chevron");
  const inPill = pillEl?.querySelector<HTMLElement>(".chevron");
  if (!inBox || !inPill) return;
  const a = inPill.getBoundingClientRect();
  const b = inBox.getBoundingClientRect();
  const dx = a.left - b.left, dy = a.top - b.top;
  if (opening) {
    play(inBox, p.e.map((e) => ({ transform: `translate(${lerp(dx, 0, e)}px, ${lerp(dy, 0, e)}px) rotate(${180 * e}deg)` })), p);
  } else {
    play(inBox, p.e.map((e) => ({ transform: `translate(${lerp(0, dx, e)}px, ${lerp(0, dy, e)}px) rotate(${180 * (1 - e)}deg)` })), p);
  }
}

/** Quiet: the layout changes at once; the opened box's frame is there at once (above its neighbours) and its content
 *  fades in; the notes that moved settle from where they were on a short ease-out, sliding out from under the box. */
function quiet(c: NoteChange, m: MarginMotion) {
  const settle = { duration: m.settle };
  for (const mv of c.moves) {
    if (Math.abs(mv.from - mv.to) < 0.5) continue;
    play(mv.el, [{ transform: `translateY(${mv.from}px)` }, { transform: `translateY(${mv.to}px)` }], settle, { easing: `cubic-bezier(${CURVES.outQuart.bezier.join(",")})` });
  }
  if (c.opened) {
    const w = c.opened.wrapper;
    w.style.zIndex = "2";
    const inner = c.opened.box.firstElementChild as HTMLElement | null;
    if (inner) play(inner, [{ opacity: 0 }, { opacity: 1 }], { duration: m.quietIn }, { easing: "ease-out" });
    const done = () => {
      w.style.zIndex = "";
    };
    cleanups.add(done);
    play(w, [{ opacity: 1 }, { opacity: 1 }], { duration: Math.max(m.settle, m.quietIn) }).finished.then(done, done);
  } else if (c.closed) {
    const kids = [...c.closed.pill.children] as HTMLElement[];
    for (const k of kids) play(k, [{ opacity: 0 }, { opacity: 1 }], { duration: m.quietOut }, { easing: "ease-out" });
  }
}

/** The contract's scroll on the note's own timing: the same curve and duration (Reveal), spring (Morph) or the
 *  settle (Quiet), slowed with the rest. Stops if the reader scrolls. */
export function scrollWithNote(pane: HTMLElement, top: number, opening: boolean) {
  const m = state;
  const from = pane.scrollTop;
  const to = Math.max(0, Math.min(top, pane.scrollHeight - pane.clientHeight));
  if (Math.abs(to - from) < 1) return;
  if (reducedMotion() || skipping()) {
    pane.scrollTop = to;
    return;
  }
  const p =
    m.mode === "morph" ? spring(opening ? m.response : m.closeResponse) : m.mode === "quiet" ? tween(m.settle, "outQuart") : tween(opening ? m.open : m.close, m.curve);
  let start = 0;
  let id = 0;
  const stop = () => {
    cancelAnimationFrame(id);
    pane.removeEventListener("wheel", stop);
    pane.removeEventListener("touchstart", stop);
    pane.removeEventListener("keydown", stop);
  };
  pane.addEventListener("wheel", stop, { passive: true });
  pane.addEventListener("touchstart", stop, { passive: true });
  pane.addEventListener("keydown", stop);
  const n = p.e.length - 1;
  const step = (now: number) => {
    if (!start) start = now;
    const x = Math.min(1, ((now - start) * state.rate) / p.duration);
    const f = x * n;
    const i = Math.min(n - 1, Math.floor(f));
    const e = lerp(p.e[i], p.e[i + 1], f - i);
    pane.scrollTop = lerp(from, to, e);
    if (x < 1) id = requestAnimationFrame(step);
    else stop();
  };
  id = requestAnimationFrame(step);
  cleanups.add(stop);
}
