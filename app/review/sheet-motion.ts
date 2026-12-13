"use client";
// The phone's contract sheet's motion (Adi's pick, Dec 13, from /proto/motion; docs/decisions/2026-12-12-motion.md).
// Up and down on a critically damped spring (no bounce; SwiftUI's .smooth): --motion-sheet-in (0.3s) up,
// --motion-sheet-out (0.5s) down, sampled once a frame into keyframes (motion.ts's springFrames), so the compositor
// runs it. The scrim is a function of the sheet's place on the same frames, so the two land together. A move that
// starts mid-way (closing while it opens, a release after a drag) starts from where the sheet is, at the speed it was
// moving.
//   Drag to dismiss: a touch that pulls down while the contract is at its top (and has been for 100ms, so a fast
//   scroll that reaches the top doesn't carry on into a dismiss) moves the sheet 1:1, and the scrim with it; pulled up
//   past its open place it gives with capped tension. Let go past a quarter of its height or with a downward flick
//   (0.5px/ms over the last 100ms, unless the finger sat still 90ms or came back 10px), it closes on the down spring
//   from where it is at the finger's speed; otherwise it springs back (--motion-sheet-back, 0.3s). Touch events, so it
//   can take over from the contract's own scroll (preventDefault on touchmove).
// Reduce motion: no slide; the sheet and the scrim fade over --motion-sheet-fade (200ms). Once a close has finished,
// onClosed tells Queue, which hides the closed sheet (visibility: hidden) so Safari doesn't tint its toolbar from it.

import { useLayoutEffect, useRef } from "react";
import { capped, currentTranslate, motionRoles, reducedMotion, springFrames } from "./motion.ts";

export function useSheetMotion(
  open: boolean,
  setOpen: (v: boolean) => void,
  refs: { sheet: React.RefObject<HTMLElement | null>; scrim: React.RefObject<HTMLElement | null>; body: React.RefObject<HTMLElement | null> },
  /** Called once a close has finished (not if the sheet opens again first): Queue hides the closed sheet then. */
  onClosed?: () => void,
) {
  const handoff = useRef<{ y: number; v: number } | null>(null);
  const first = useRef(true);

  // Up and down.
  useLayoutEffect(() => {
    const a = refs.sheet.current;
    if (first.current) {
      first.current = false;
      return;
    }
    if (!a) return;
    const m = motionRoles();
    const r = rig(a, refs.scrim.current);
    const h = handoff.current;
    handoff.current = null;
    const running = a.getAnimations().length > 0;
    const fromY = h ? h.y : running ? currentTranslate(a, "y") : open ? r.H : 0;
    r.stop();
    let anim: Animation | null;
    if (reducedMotion()) {
      const fade = { duration: m.sheetFade, easing: "ease-out" };
      const sc = refs.scrim.current;
      sc?.animate([{ opacity: open ? 0 : 1 }, { opacity: open ? 1 : 0 }], fade);
      if (open) anim = a.animate([{ opacity: 0 }, { opacity: 1 }], fade);
      else {
        // Closing, the aside itself is hidden (Queue hides it the moment a close starts, for Safari's toolbar) and its
        // one child, the layer holding everything it shows, fades as a group instead, holding 0 until the sheet next
        // opens (stop() cancels it).
        const layer = a.firstElementChild;
        anim = layer ? layer.animate([{ opacity: 1 }, { opacity: 0 }], { ...fade, fill: "forwards" }) : null;
      }
    } else anim = r.run(fromY, open ? 0 : r.H, h?.v ?? 0, open ? m.sheetIn : m.sheetOut);
    // A close that runs to its end (one cut short by opening again is cancelled, and says nothing).
    if (!open) {
      if (anim) anim.onfinish = () => onClosed?.();
      else onClosed?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Drag to dismiss.
  useLayoutEffect(() => {
    const a = refs.sheet.current;
    const body = refs.body.current;
    if (!a || !body) return;
    let notTopAt = 0;
    const onScroll = () => {
      if (body.scrollTop > 0) notTopAt = performance.now();
    };
    let start: { x: number; y: number; t: number } | null = null;
    let engaged = false;
    let r: ReturnType<typeof rig> | null = null;
    let y = 0;
    let furthest = 0;
    let samples: { t: number; y: number }[] = [];
    const ts = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      start = { x: t.clientX, y: t.clientY, t: e.timeStamp };
      engaged = false;
      furthest = 0;
      samples = [{ t: e.timeStamp, y: t.clientY }];
    };
    const tm = (e: TouchEvent) => {
      if (!start) return;
      const t = e.touches[0];
      const dx = t.clientX - start.x;
      const dy = t.clientY - start.y;
      if (!engaged) {
        if (Math.hypot(dx, dy) < 10) return;
        const atTop = body.scrollTop <= 0 && performance.now() - notTopAt > 100;
        if (Math.abs(dy) > Math.abs(dx) && dy > 0 && atTop) {
          engaged = true;
          r = rig(a, refs.scrim.current);
          r.stop();
          start.y = t.clientY - 1;
        } else {
          start = null;
          return;
        }
      }
      if (e.cancelable) e.preventDefault();
      const d = t.clientY - start.y;
      y = d >= 0 ? d : capped(d);
      furthest = Math.max(furthest, y);
      samples.push({ t: e.timeStamp, y: t.clientY });
      while (samples.length > 2 && e.timeStamp - samples[0].t > 100) samples.shift();
      if (!reducedMotion()) r?.show(y);
    };
    const te = (e: TouchEvent) => {
      if (!start || !engaged || !r) {
        start = null;
        return;
      }
      start = null;
      engaged = false;
      const last = samples[samples.length - 1];
      const recent = samples.filter((s) => e.timeStamp - s.t <= 100);
      const v = e.timeStamp - last.t > 90 || recent.length < 2 ? 0 : (recent[recent.length - 1].y - recent[0].y) / Math.max(1, recent[recent.length - 1].t - recent[0].t);
      const backedOff = furthest - y > 10;
      if (!backedOff && (y > r.H / 4 || v > 0.5)) {
        // The close takes over from here (the effect above starts it before the next paint).
        handoff.current = { y: reducedMotion() ? 0 : y, v: Math.max(0, v) };
        setOpen(false);
        return;
      }
      // Back: a quick spring, no bounce, from where it is.
      r.clear();
      r.run(y, 0, v, motionRoles().sheetBack);
    };
    body.addEventListener("scroll", onScroll, { passive: true });
    a.addEventListener("touchstart", ts, { passive: true });
    a.addEventListener("touchmove", tm, { passive: false });
    a.addEventListener("touchend", te);
    a.addEventListener("touchcancel", te);
    return () => {
      body.removeEventListener("scroll", onScroll);
      a.removeEventListener("touchstart", ts);
      a.removeEventListener("touchmove", tm);
      a.removeEventListener("touchend", te);
      a.removeEventListener("touchcancel", te);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

/** The sheet and its scrim as functions of the sheet's place `y` (0 open, H closed). Reads layout once, when made (at
 *  a toggle or a drag's start), never per frame. */
function rig(a: HTMLElement, scrim: HTMLElement | null) {
  const H = a.offsetHeight + 64;
  const p = (y: number) => Math.max(0, Math.min(1, 1 - y / H));
  const clear = () => {
    a.style.translate = "";
    if (scrim) scrim.style.opacity = "";
  };
  return {
    H,
    clear,
    /** Stop whatever is running, everything left as CSS has it. */
    stop() {
      [a, a.firstElementChild, scrim].forEach((el) => el?.getAnimations().forEach((x) => x.cancel()));
      clear();
    },
    /** Follow a finger: the sheet at `y` now, the scrim to match. */
    show(y: number) {
      a.style.translate = `0 ${y}px`;
      if (scrim) scrim.style.opacity = String(p(y));
    },
    /** Spring from `fromY` to `toY` at `v` px/ms, `response` ms. */
    run(fromY: number, toY: number, v: number, response: number) {
      const f = springFrames(fromY, toY, v, response, 0);
      if (!f) return null;
      const opts = { duration: f.duration, easing: "linear" };
      const kf = (fn: (y: number) => Keyframe) => f.values.map((y, i) => ({ ...fn(y), offset: f.offsets[i] }));
      scrim?.animate(kf((y) => ({ opacity: p(y) })), opts);
      return a.animate(kf((y) => ({ translate: `0 ${y}px` })), opts);
    },
  };
}
