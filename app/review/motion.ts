"use client";
// The app's motion (Adi's picks, Dec 13 from /proto/motion and Dec 14 from /proto/motion2;
// docs/decisions/2026-12-12-motion.md): the phone's contract sheet (sheet-motion.ts), the contract menus on phones and
// tablet (contract-picker.tsx), moving between notes on a phone (carousel.tsx), switching themes (theme-switch.tsx)
// and Margin's notes opening and closing (note-motion.ts); the page transition from a landing card to the review
// and back, through the loading screen (app/transition/page-transition.tsx, Dec 20); and switching contracts from
// Margin's sidebar (contract-switch.ts, Dec 21).
// Their timings, springs and curve are roles in app/globals.css (the Motion roles); motionRoles() reads them once.
// Here: the reader, the spring sampler and the drag helpers they share.

/** The motion roles from app/globals.css, as numbers: durations and spring responses in ms, the rest as written. */
export type MotionRoles = {
  sheetIn: number; sheetOut: number; sheetBack: number; sheetFade: number;
  menuIn: number; menuOut: number; menuScaleIn: number; menuScaleOut: number; easeMenuIn: string; easeMenuOut: string; menuFadeIn: number; menuFadeOut: number;
  theme: number; easeTheme: string; themeFade: number;
  unfold: number; fold: number; easeUnfold: string; unfoldLabelOut: number; unfoldTitleFrom: number; unfoldTitleTo: number;
  foldTitleFrom: number; foldTitleTo: number; foldCardFrom: number; unfoldFadeIn: number; unfoldFadeOut: number; unfoldRoom: number; navFade: number;
  noteGap: number; snapProjection: number; snapDistance: number; snapVelocity: number; note: number; noteBounce: number; noteBack: number; noteFade: number;
  handoffOut: number;
  tipHold: number;
  pageOut: number; pageIn: number; easeFade: string; pageFade: number; loadingHold: number; loadingCycle: number;
  switchOut: number; switchIn: number; switchFade: number; glide: number;
};

let roles: MotionRoles | null = null;
/** Read once, on first use (the roles don't change while the page is open). */
export function motionRoles(): MotionRoles {
  if (roles) return roles;
  const cs = getComputedStyle(document.documentElement);
  const raw = (name: string) => cs.getPropertyValue(name).trim();
  const ms = (name: string) => {
    const v = raw(name);
    return v.endsWith("ms") ? parseFloat(v) : v.endsWith("s") ? parseFloat(v) * 1000 : parseFloat(v);
  };
  const num = (name: string) => parseFloat(raw(name));
  roles = {
    sheetIn: ms("--motion-sheet-in"), sheetOut: ms("--motion-sheet-out"), sheetBack: ms("--motion-sheet-back"), sheetFade: ms("--motion-sheet-fade"),
    menuIn: ms("--motion-menu-in"), menuOut: ms("--motion-menu-out"), menuScaleIn: num("--motion-menu-scale-in"), menuScaleOut: num("--motion-menu-scale-out"),
    easeMenuIn: raw("--ease-menu-in"), easeMenuOut: raw("--ease-menu-out"), menuFadeIn: ms("--motion-menu-fade-in"), menuFadeOut: ms("--motion-menu-fade-out"),
    theme: ms("--motion-theme"), easeTheme: raw("--ease-theme"), themeFade: ms("--motion-theme-fade"),
    unfold: ms("--motion-unfold"), fold: ms("--motion-fold"), easeUnfold: raw("--ease-unfold"),
    unfoldLabelOut: num("--unfold-label-out"), unfoldTitleFrom: num("--unfold-title-from"), unfoldTitleTo: num("--unfold-title-to"),
    foldTitleFrom: num("--fold-title-from"), foldTitleTo: num("--fold-title-to"), foldCardFrom: num("--fold-card-from"),
    unfoldFadeIn: ms("--motion-unfold-fade-in"), unfoldFadeOut: ms("--motion-unfold-fade-out"),
    unfoldRoom: num("--unfold-room"), navFade: num("--nav-fade"),
    noteGap: num("--note-card-gap"), snapProjection: ms("--motion-snap-projection"), snapDistance: num("--motion-snap-distance"), snapVelocity: num("--motion-snap-velocity"),
    note: ms("--motion-note"), noteBounce: num("--motion-note-bounce"), noteBack: ms("--motion-note-back"), noteFade: ms("--motion-note-fade"),
    handoffOut: ms("--motion-handoff-out"),
    tipHold: ms("--tip-hold"),
    pageOut: ms("--motion-page-out"), pageIn: ms("--motion-page-in"), easeFade: raw("--ease-fade"), pageFade: ms("--motion-page-fade"),
    loadingHold: ms("--motion-loading-hold"), loadingCycle: ms("--motion-loading-cycle"),
    switchOut: ms("--motion-switch-out"), switchIn: ms("--motion-switch-in"), switchFade: ms("--motion-switch-fade"), glide: ms("--motion-glide"),
  };
  return roles;
}

/** A CSS easing as a function of progress (0–1), for motion that can't be an animation on an element (Margin's scroll
 *  to the clause runs on the unfold's curve): `cubic-bezier(x1, y1, x2, y2)`, solved for x by Newton's method with
 *  bisection as the fallback; `linear` otherwise. */
export function easing(css: string): (t: number) => number {
  const m = /cubic-bezier\(\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*\)/.exec(css);
  if (!m) return (t) => t;
  const [x1, y1, x2, y2] = m.slice(1).map(Number);
  const bez = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  const dx = (t: number) => 3 * x1 * (1 - t) ** 2 + 6 * (x2 - x1) * t * (1 - t) + 3 * (1 - x2) * t * t;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) {
      const e = bez(x1, x2, t) - x;
      const d = dx(t);
      if (Math.abs(e) < 1e-6) return bez(y1, y2, t);
      if (Math.abs(d) < 1e-6) break;
      t -= e / d;
    }
    let lo = 0;
    let hi = 1;
    t = x;
    for (let i = 0; i < 40; i++) {
      const e = bez(x1, x2, t) - x;
      if (Math.abs(e) < 1e-7) break;
      if (e > 0) hi = t;
      else lo = t;
      t = (lo + hi) / 2;
    }
    return bez(y1, y2, t);
  };
}

export const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** iOS's rubber band past an end: follows at 0.55 at first, less with every pixel, never past `dimension`. */
export const rubberBand = (over: number, dimension: number) =>
  Math.sign(over) * (1 - 1 / ((Math.abs(over) * 0.55) / dimension + 1)) * dimension;

/** Capped tension for a direction that isn't allowed (Sonner's): 10px gives 5, never past `limit`. */
export const capped = (delta: number, limit = 20) => delta / (1.5 + Math.abs(delta) / limit);

/** A damped spring from `from` to `to`, starting at `velocity` (px/ms, signed like the value): its value sampled once
 *  a frame (60 a second) as keyframes with linear steps between them, and its duration, for element.animate(). `response`
 *  is the spring's period in ms (SwiftUI's and UIKit's response: stiffness (2π/response)²), `bounce` 0 is
 *  critically damped (damping ratio 1 - bounce). Plain keyframes, not a CSS linear() easing, so Safari hands the
 *  animation to its compositor (Core Animation) and it keeps running when the main thread is busy; a slowed
 *  playbackRate slows it like any animation. The duration ends when the value is within half a pixel of `to` for good. */
export function springFrames(from: number, to: number, velocity: number, response: number, bounce = 0) {
  const d = from - to;
  if (Math.abs(d) < 0.5) return null;
  const w = (2 * Math.PI) / response;
  const z = Math.min(1, Math.max(0.05, 1 - bounce));
  const v0 = velocity / d;
  const wd = w * Math.sqrt(Math.max(0, 1 - z * z));
  const y = (t: number) =>
    z >= 1 ? (1 + (w + v0) * t) * Math.exp(-w * t) : Math.exp(-z * w * t) * (Math.cos(wd * t) + ((z * w + v0) / wd) * Math.sin(wd * t));
  let duration = 0;
  for (let t = 0; t < 4000; t += 4) if (Math.abs(y(t) * d) > 0.5) duration = t + 4;
  duration = Math.max(60, duration);
  const n = Math.max(2, Math.min(150, Math.round(duration / (1000 / 60))));
  const values: number[] = [];
  const offsets: number[] = [];
  for (let i = 0; i <= n; i++) {
    values.push(to + d * y((duration * i) / n));
    offsets.push(i / n);
  }
  values[n] = to;
  return { values, offsets, duration };
}

/** The release velocity (px/ms): the finger's last moves over VELOCITY_WINDOW ms, measured from the last move that
 *  went anywhere (iOS often sends a last touchmove at the same spot, and the touchend has none, which would read a fast
 *  flick as still); 0 if the finger sat still for 90ms before it lifted. `how` says how it was measured. Samples are
 *  the touchstart and every touchmove, {t: ms, x: px}. */
export const VELOCITY_WINDOW = 80;
export function releaseVelocity(samples: { t: number; x: number }[], tEnd: number) {
  let k = samples.length - 1;
  let still = 0;
  while (k > 0 && samples[k].x === samples[k - 1].x) {
    k--;
    still++;
  }
  const last = samples[k];
  const held = tEnd - last.t;
  const skipped = still ? `, ${still} still move${still > 1 ? "s" : ""} skipped` : "";
  if (k === 0) return { v: 0, how: `no move${skipped}` };
  if (held > 90) return { v: 0, how: `held ${Math.round(held)}ms before the lift${skipped}` };
  let j = k - 1;
  while (j > 0 && last.t - samples[j - 1].t <= VELOCITY_WINDOW) j--;
  // At least 8ms apart, so two moves stamped together can't make a huge speed.
  while (j > 0 && last.t - samples[j].t < 8) j--;
  const dt = last.t - samples[j].t;
  if (dt <= 0) return { v: 0, how: `moves with one timestamp${skipped}` };
  return { v: (last.x - samples[j].x) / dt, how: `${k - j} move${k - j > 1 ? "s" : ""} over ${Math.round(dt)}ms${skipped}` };
}

/** iOS paging: a release is projected this far ahead at its speed (--motion-snap-projection; UIScrollView's fast
 *  deceleration rate, 0.99 a ms, carries a flick about 100ms of its speed; 200ms is a little more generous, a card being
 *  wider than a thumb's travel), and the card nearest the projected point is where it goes. */
export const PROJECT_MS = 200;

/** Where a released swipe goes, as a page from the current note (the track at -page × step). `from` is the card the
 *  swipe started from (the note at rest, or the one a snap it caught was going to), `dx` the finger's travel, `v` its
 *  release velocity, `furthest` the furthest it got. The swipe is measured by its own travel and speed from `from`, so
 *  every swipe moves one card on even when it catches the track partway: the card nearest the projected point (its
 *  travel plus `project` ms at its speed), one at most from `from`; then Adi's two thresholds as fallbacks that can only
 *  move it on: travel past `distance` of a card, or a flick faster than `velocity` the way it was dragged (neither if
 *  the finger came back 10px from the furthest it got). So a decisive short flick and a slow drag past half both go;
 *  only a hesitant short drag springs back. `projected` is the travel plus the projection, in px. */
export function decideSnap(o: { from: number; dx: number; v: number; step: number; furthest: number; distance: number; velocity: number; project?: number }) {
  const { from } = o;
  const projected = o.dx + o.v * (o.project ?? PROJECT_MS);
  const page = from - o.dx / o.step;
  const projectedPage = from - projected / o.step;
  const backedOff = o.furthest - Math.abs(o.dx) > 10;
  const pct = (x: number) => `${Math.round(Math.abs(x) * 100)}%`;
  let n = Math.max(from - 1, Math.min(from + 1, Math.round(projectedPage)));
  let why = `projected ${pct(projectedPage - from)} of a card, ${n === from ? "short of" : "past"} half`;
  if (n === from && backedOff) why += "; came back from the furthest it got";
  else if (n === from) {
    if (Math.abs(page - from) > o.distance) {
      n = from + Math.sign(page - from);
      why += `; dragged ${pct(page - from)}, past ${pct(o.distance)}`;
    } else if (Math.abs(o.v) > o.velocity && Math.sign(o.v) === Math.sign(o.dx)) {
      n = from + (o.dx < 0 ? 1 : -1);
      why += `; a flick over ${o.velocity}px/ms`;
    }
  }
  return { n, projected, why };
}

/** Where an element sits along an axis right now, animated or not. */
export function currentTranslate(el: HTMLElement, axis: "x" | "y") {
  const cs = getComputedStyle(el);
  const t = cs.transform;
  if (t && t !== "none") {
    const m = new DOMMatrixReadOnly(t);
    return axis === "x" ? m.m41 : m.m42;
  }
  const tr = cs.translate;
  if (tr && tr !== "none") {
    const parts = tr.split(" ").map(parseFloat);
    return axis === "x" ? parts[0] || 0 : parts[1] || 0;
  }
  return 0;
}
