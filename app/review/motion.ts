"use client";
// The phone's motion (Dec 12, /proto/motion): today's, and the options Adi is choosing from, one setting per motion
// (the contract sheet, the bar's menu, moving between notes). Production runs today's until he picks (every setting
// at "today" or off); /proto/motion switches them and tunes the values live. Read it through useMotion(), so a
// change re-renders what depends on it.

import { useSyncExternalStore } from "react";

export type SheetMode = "today" | "refined" | "ios";
export type NoteMode = "today" | "A" | "B" | "C";

export type Motion = {
  sheet: {
    mode: SheetMode;
    /** refined: a cubic-bezier slide, the scrim on the same duration and curve. */
    enter: number;
    exit: number;
    curve: string;
    /** ios: a critically damped spring (SwiftUI's .smooth), response in seconds, the exit a little quicker. */
    response: number;
    exitResponse: number;
    /** ios: drag the sheet down to dismiss; the page behind scales down with rounded corners (a page sheet). */
    drag: boolean;
    scalePage: boolean;
    /** ios: the sheet's contents fade out as it closes: on the same spring ("same"), or a quicker one so they're gone
     *  a little before the end ("early"); a drag ties their opacity to its distance. */
    contentFade: "off" | "same" | "early";
    /** early: the contents are gone once the sheet has travelled this share of the way down. */
    fadeBy: number;
  };
  menu: {
    refined: boolean;
    /** fade: opacity, a 6px rise and 0.98 → 1 on `curve` over enter/exit ms. grow: out of the picker pill (scale from
     *  `from`, a blur clearing, opacity) on a critically damped spring. morph: the pill's box opens into the menu's
     *  (clip-path and a move), the rows fading in once it's mostly open. Springs: `response`, `exitResponse` (s). */
    mode: "fade" | "grow" | "morph";
    enter: number;
    exit: number;
    curve: string;
    response: number;
    exitResponse: number;
    from: number;
  };
  note: {
    /** A: full width, neighbours one gap away. B: the note narrows so the neighbours peek at both sides. C: B with
     *  depth, the neighbours smaller and dimmer, growing as they come to the middle. */
    mode: NoteMode;
    gap: number;
    peek: number;
    scale: number;
    dim: number;
    /** Snap past this share of a card's width, or a flick faster than `velocity` (px/ms over the last 100ms). */
    distance: number;
    velocity: number;
    /** The snap's spring: response in seconds; a swipe's snap lands with `bounce` (a button's never bounces). */
    response: number;
    bounce: number;
  };
};

/** Ease-out for what enters, leaves or settles (Vaul's): fast start, long soft landing. */
export const CURVE_DRAWER = "cubic-bezier(0.32, 0.72, 0, 1)";
export const CURVE_OUT_QUINT = "cubic-bezier(0.23, 1, 0.32, 1)";
export const CURVE_OUT_CUBIC = "cubic-bezier(0.33, 1, 0.68, 1)";
/** A softer ease-out (easeOutQuad): it starts at 1.8× the average speed, the drawer curve at 2.25×. */
export const CURVE_GENTLE = "cubic-bezier(0.25, 0.46, 0.45, 0.94)";

export const DEFAULTS: Motion = {
  sheet: { mode: "today", enter: 300, exit: 220, curve: CURVE_DRAWER, response: 0.5, exitResponse: 0.4, drag: true, scalePage: true, contentFade: "off", fadeBy: 0.7 },
  menu: { refined: false, mode: "fade", enter: 200, exit: 140, curve: CURVE_DRAWER, response: 0.45, exitResponse: 0.35, from: 0.6 },
  note: { mode: "today", gap: 12, peek: 16, scale: 0.94, dim: 0.6, distance: 0.3, velocity: 0.5, response: 0.45, bounce: 0.1 },
};

export const MOTION: Motion = structuredClone(DEFAULTS);

const listeners = new Set<() => void>();
let version = 0;
export function setMotion(next: Motion) {
  Object.assign(MOTION, structuredClone(next));
  version++;
  listeners.forEach((l) => l());
}
export function useMotion() {
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => version,
    () => 0,
  );
  return MOTION;
}

export const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** iOS's rubber band past an end: follows at 0.55 at first, less with every pixel, never past `dimension`. */
export const rubberBand = (over: number, dimension: number) =>
  Math.sign(over) * (1 - 1 / ((Math.abs(over) * 0.55) / dimension + 1)) * dimension;

/** Capped tension for a direction that isn't allowed (Sonner's): 10px gives 5, never past `limit`. */
export const capped = (delta: number, limit = 20) => delta / (1.5 + Math.abs(delta) / limit);

/** A damped spring from `from` to `to`, starting at `velocity` (px/ms, signed like the value): its value sampled once
 *  a frame (60 a second) as keyframes with linear steps between them, and its duration, for element.animate(). `response`
 *  is the spring's period in seconds (SwiftUI's and UIKit's response: stiffness (2π/response)²), `bounce` 0 is
 *  critically damped (damping ratio 1 - bounce). Plain keyframes, not a CSS linear() easing, so Safari hands the
 *  animation to its compositor (Core Animation) and it keeps running when the main thread is busy; a slowed
 *  playbackRate slows it like any animation. The duration ends when the value is within half a pixel of `to` for good. */
export function springFrames(from: number, to: number, velocity: number, response: number, bounce = 0) {
  const d = from - to;
  if (Math.abs(d) < 0.5) return null;
  const w = (2 * Math.PI) / (response * 1000);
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

/** Run a spring on an element: `frame(value, progress)` gives each keyframe (progress 0 at `from`, 1 at `to`). */
export function animateSpring(
  el: Element,
  from: number,
  to: number,
  velocity: number,
  response: number,
  bounce: number,
  frame: (value: number, progress: number) => Keyframe,
  fill: FillMode = "none",
) {
  const f = springFrames(from, to, velocity, response, bounce);
  if (!f) return null;
  return el.animate(
    f.values.map((v, i) => ({ ...frame(v, (v - from) / (to - from)), offset: f.offsets[i] })),
    { duration: f.duration, easing: "linear", fill },
  );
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
