"use client";
// The phone's contract menu's motion (Dec 12, /proto/motion round 3; production shows and hides it in one frame until
// Adi picks). Three ways in and out, MOTION.menu.mode:
//   fade   from the bar's side (transform-origin bottom): opacity 0 → 1, 6px up and 0.98 → 1, on MOTION.menu's curve over
//          `enter` ms; out on the same curve over `exit` ms, back to 0.98 and 4px down. Round 2's pick, at 200/140 on
//          Drawer; Adi found it snappy, so the card offers it slower on a softer ease-out.
//   grow   iOS 26's menus: it grows out of the picker pill (transform-origin at the pill's centre), scale `from` → 1, a
//          blur clearing (8px → 0) and opacity (all there by 40% of the way), on a critically damped spring (`response`);
//          out, it shrinks back into the pill on `exitResponse`.
//   morph  the pill becomes the menu: the menu's box, clipped to the pill's shape and moved onto it, opens to its own
//          (clip-path inset and a move, the corners from the pill's round to the menu's 24px) on the spring; the rows
//          fade in over the second half; out, the rows go first and the box closes back into the pill.
// Springs are sampled once a frame into keyframes (motion.ts), so the compositor runs them. Reduced motion: opacity
// only, 150ms in, 100ms out. Both read the pill's and the menu's boxes once, before they start.

import { MOTION, reducedMotion, springFrames } from "./motion.ts";

// The springs run over a range of 150 (about the menu's travel in px), so they end within half a pixel of rest.
const RANGE = 150;
const clamp = (v: number) => Math.max(0, Math.min(1, v));

export function menuMotion(el: HTMLElement, pill: HTMLElement | null, entering: boolean, done?: () => void): Animation[] {
  const m = MOTION.menu;
  const rows = [...el.querySelectorAll<HTMLElement>("[role=option]")];
  const finish = (anims: Animation[]) => {
    const main = anims[0];
    if (main && done) main.onfinish = done;
    else done?.();
    return anims;
  };

  if (reducedMotion()) {
    return finish([el.animate([{ opacity: entering ? 0 : 1 }, { opacity: entering ? 1 : 0 }], { duration: entering ? 150 : 100, easing: "ease-out", fill: entering ? "none" : "forwards" })]);
  }

  if (m.mode === "fade" || !pill) {
    el.style.transformOrigin = "bottom";
    const away = entering ? "translate3d(0,6px,0) scale(0.98)" : "translate3d(0,4px,0) scale(0.98)";
    return finish([
      el.animate(
        entering ? [{ opacity: 0, transform: away }, { opacity: 1, transform: "none" }] : [{ opacity: 1, transform: "none" }, { opacity: 0, transform: away }],
        { duration: entering ? m.enter : m.exit, easing: m.curve, fill: entering ? "none" : "forwards" },
      ),
    ]);
  }

  const f = springFrames(entering ? 0 : RANGE, entering ? RANGE : 0, 0, entering ? m.response : m.exitResponse, 0);
  if (!f) return finish([]);
  const opts: KeyframeAnimationOptions = { duration: f.duration, easing: "linear", fill: entering ? "none" : "forwards" };
  const kf = (fn: (p: number) => Keyframe) => f.values.map((v, i) => ({ ...fn(v / RANGE), offset: f.offsets[i] }));
  const box = el.getBoundingClientRect();
  const pb = pill.getBoundingClientRect();

  if (m.mode === "grow") {
    el.style.transformOrigin = `${pb.left + pb.width / 2 - box.left}px ${pb.top + pb.height / 2 - box.top}px`;
    return finish([
      el.animate(
        kf((p) => ({ transform: `scale(${m.from + (1 - m.from) * p})`, opacity: clamp(p / 0.4), filter: `blur(${(8 * (1 - p)).toFixed(2)}px)` })),
        opts,
      ),
    ]);
  }

  // morph: at p = 0 the box is clipped to the pill's size and moved onto it; at 1 it's the menu (the clip held 48px
  // outside the box, past its shadow, so nothing is cut at rest and the clip can go without a change).
  const dy = pb.bottom - box.bottom;
  const at0 = { top: box.height - pb.height, right: box.right - pb.right, bottom: 0, left: pb.left - box.left, r: pb.height / 2 };
  const at1 = { top: -48, right: -48, bottom: -48, left: -48, r: 24 + 48 };
  const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
  // The corners: the pill's round until the box is mostly open, then the menu's (the clip's radius grows with its 48px
  // margin only once the edges are past the box).
  const clip = (p: number) => {
    const out = clamp((p - 0.85) / 0.15);
    const t = lerp(at0.top, 0, p) + lerp(0, at1.top, out);
    const r = lerp(at0.right, 0, p) + lerp(0, at1.right, out);
    const b = lerp(at0.bottom, 0, p) + lerp(0, at1.bottom, out);
    const l = lerp(at0.left, 0, p) + lerp(0, at1.left, out);
    const rad = lerp(lerp(at0.r, 24, p), at1.r, out);
    return `inset(${t.toFixed(2)}px ${r.toFixed(2)}px ${b.toFixed(2)}px ${l.toFixed(2)}px round ${rad.toFixed(2)}px)`;
  };
  const anims = [el.animate(kf((p) => ({ clipPath: clip(p), transform: `translate3d(0,${(dy * (1 - p)).toFixed(2)}px,0)` })), opts)];
  rows.forEach((row) => anims.push(row.animate(kf((p) => ({ opacity: clamp((p - 0.5) / 0.4) })), opts)));
  return finish(anims);
}
