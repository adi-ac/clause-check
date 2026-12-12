"use client";
// The phone's motion (Dec 12, /proto/motion): today's, and the refined set Adi is choosing from, one switch per motion
// (the sheet, the bar's menu, moving between notes). Production runs today's until he picks (refined: false);
// /proto/motion switches them and tunes the values live. Read it through useMotion(),
// so a change re-renders what depends on it.

import { useSyncExternalStore } from "react";

export type Motion = {
  sheet: { refined: boolean; enter: number; exit: number; curve: string };
  menu: { refined: boolean; enter: number; exit: number; curve: string };
  note: {
    refined: boolean;
    /** The one transition between notes, for a chevron, a decision and a swipe alike: both notes move together, the
     *  old one out and the new one in, by the note's width plus the side padding. */
    duration: number;
    curve: string;
    /** A swipe let go faster than the curve starts shortens the duration so the note leaves at the finger's speed. */
    velocityAware: boolean;
    /** A swipe that doesn't pass the threshold goes back. */
    back: number;
    /** Threshold: a share of the note's width, or a flick (px/ms over the last 100ms). */
    distance: number;
    velocity: number;
  };
};

/** Ease-out for what enters, leaves or settles (Vaul's): fast start, long soft landing. */
export const CURVE_DRAWER = "cubic-bezier(0.32, 0.72, 0, 1)";
export const CURVE_OUT_QUINT = "cubic-bezier(0.23, 1, 0.32, 1)";
export const CURVE_OUT_CUBIC = "cubic-bezier(0.33, 1, 0.68, 1)";

export const DEFAULTS: Motion = {
  sheet: { refined: false, enter: 300, exit: 220, curve: CURVE_DRAWER },
  menu: { refined: false, enter: 200, exit: 140, curve: CURVE_DRAWER },
  note: { refined: false, duration: 300, curve: CURVE_DRAWER, velocityAware: true, back: 280, distance: 0.25, velocity: 0.4 },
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

/** A cubic-bezier's slope at its start (y1 / x1): how fast it leaves, as a multiple of the average speed. */
export function startSlope(curve: string) {
  const m = curve.match(/cubic-bezier\(\s*([\d.]+)\s*,\s*([\d.]+)/);
  return m ? Number(m[2]) / Math.max(0.01, Number(m[1])) : 1;
}

/** iOS's rubber band past an end: follows at 0.55 at first, less with every pixel, never past `dimension`. */
export const rubberBand = (over: number, dimension: number) =>
  Math.sign(over) * (1 - 1 / ((Math.abs(over) * 0.55) / dimension + 1)) * dimension;
