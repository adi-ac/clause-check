"use client";
// The phone's contract sheet as an iOS sheet (Dec 12, /proto/motion, MOTION.sheet.mode "ios"; production keeps today's).
// Entry and exit on a critically damped spring (motion.ts's spring, SwiftUI's .smooth: no bounce, response 0.5s in and
// 0.4s out), sampled into CSS linear() for WAAPI on the sheet's translate; the scrim's opacity and the page behind run
// on the same spring, so all three land together. A move that starts mid-way (closing while it opens, a release after
// a drag) starts from where the sheet is, at the speed it was moving.
//   Drag to dismiss (MOTION.sheet.drag): a touch that pulls down while the contract is at its top (and has been for
//   100ms, so a fast scroll that reaches the top doesn't carry on into a dismiss) moves the sheet 1:1; pulled up past
//   its open place it gives with capped tension. Let go past a quarter of its height or with a downward flick
//   (0.5px/ms over the last 100ms, unless the finger sat still 90ms or came back 10px), it closes on the exit spring
//   from where it is at the finger's speed; otherwise it springs back (0.3s, no bounce). Touch events, not pointer
//   events, so it can take over from the contract's own scroll (preventDefault on touchmove).
//   Page behind (MOTION.sheet.scalePage): it scales to --sheet-page-scale and moves --sheet-page-shift down with
//   --sheet-page-radius corners on a backdrop (sheet-backdrop), as an iOS page sheet's presenting view does.
// Reduced motion: no slide or scale; the sheet and the scrim fade over 200ms.

import { useLayoutEffect, useRef } from "react";
import { MOTION, capped, currentTranslate, reducedMotion, spring } from "./motion.ts";

const PAGE_SCALED = "translateY(var(--sheet-page-shift)) scale(var(--sheet-page-scale))";

export function useIosSheet(
  enabled: boolean,
  open: boolean,
  setOpen: (v: boolean) => void,
  refs: { sheet: React.RefObject<HTMLElement | null>; scrim: React.RefObject<HTMLElement | null>; page: React.RefObject<HTMLElement | null>; body: React.RefObject<HTMLElement | null> },
) {
  const handoff = useRef<{ y: number; v: number } | null>(null);
  const first = useRef(true);

  // Entry and exit.
  useLayoutEffect(() => {
    const a = refs.sheet.current;
    const sc = refs.scrim.current;
    const pg = refs.page.current;
    if (first.current) {
      first.current = false;
      return;
    }
    if (!enabled || !a) return;
    const H = a.offsetHeight + 64;
    const running = a.getAnimations().length > 0;
    const h = handoff.current;
    handoff.current = null;
    const fromY = h ? h.y : running ? currentTranslate(a, "y") : open ? H : 0;
    const toY = open ? 0 : H;
    const fromDim = sc ? (running || h ? Number(getComputedStyle(sc).opacity) : open ? 0 : 1) : 0;
    const pgFrom = pg ? getComputedStyle(pg).transform : "none";
    [a, sc, pg].forEach((el) => el?.getAnimations().forEach((x) => x.cancel()));
    a.style.translate = "";
    if (sc) sc.style.opacity = "";
    if (pg) pg.style.transform = "";
    if (reducedMotion()) {
      a.animate([{ opacity: open ? 0 : 1 }, { opacity: open ? 1 : 0 }], { duration: 200, easing: "ease-out" });
      sc?.animate([{ opacity: open ? 0 : 1 }, { opacity: open ? 1 : 0 }], { duration: 200, easing: "ease-out" });
      return;
    }
    const s = spring(fromY, toY, h?.v ?? 0, open ? MOTION.sheet.response : MOTION.sheet.exitResponse, 0);
    if (!s) return;
    a.animate([{ translate: `0 ${fromY}px` }, { translate: `0 ${toY}px` }], s);
    // The scrim and the page run on the same spring, scaled to their own range by the sheet's progress.
    const p0 = 1 - fromY / H;
    sc?.animate([{ opacity: Math.max(0, Math.min(1, open ? p0 : fromDim)) }, { opacity: open ? 1 : 0 }], s);
    if (pg && MOTION.sheet.scalePage) {
      pg.dataset.scaled = "";
      const pa = pg.animate([{ transform: pgFrom }, { transform: open ? PAGE_SCALED : "none" }], { ...s, fill: open ? "forwards" : "none" });
      if (!open) pa.onfinish = () => delete pg.dataset.scaled;
    } else if (pg) delete pg.dataset.scaled;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, enabled]);

  // Drag to dismiss.
  useLayoutEffect(() => {
    const a = refs.sheet.current;
    const body = refs.body.current;
    if (!enabled || !a || !body) return;
    let notTopAt = 0;
    const onScroll = () => {
      if (body.scrollTop > 0) notTopAt = performance.now();
    };
    let start: { x: number; y: number; t: number } | null = null;
    let engaged = false;
    let y = 0;
    let furthest = 0;
    let samples: { t: number; y: number }[] = [];
    const H = () => a.offsetHeight + 64;
    const show = (v: number) => {
      a.style.translate = `0 ${v}px`;
      const p = Math.max(0, Math.min(1, v / H()));
      if (refs.scrim.current) refs.scrim.current.style.opacity = String(1 - p);
      const pg = refs.page.current;
      if (pg && MOTION.sheet.scalePage) {
        pg.getAnimations().forEach((x) => x.cancel());
        pg.style.transform = `translateY(calc(var(--sheet-page-shift) * ${1 - p})) scale(calc(1 - (1 - var(--sheet-page-scale)) * ${1 - p}))`;
      }
    };
    const ts = (e: TouchEvent) => {
      if (!MOTION.sheet.drag || e.touches.length !== 1) return;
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
          a.getAnimations().forEach((x) => x.cancel());
          refs.scrim.current?.getAnimations().forEach((x) => x.cancel());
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
      if (!reducedMotion()) show(y);
    };
    const te = (e: TouchEvent) => {
      if (!start || !engaged) {
        start = null;
        return;
      }
      start = null;
      engaged = false;
      const last = samples[samples.length - 1];
      const recent = samples.filter((s) => e.timeStamp - s.t <= 100);
      const v = e.timeStamp - last.t > 90 || recent.length < 2 ? 0 : (recent[recent.length - 1].y - recent[0].y) / Math.max(1, recent[recent.length - 1].t - recent[0].t);
      const backedOff = furthest - y > 10;
      if (!backedOff && (y > H() / 4 || v > 0.5)) {
        handoff.current = { y: reducedMotion() ? 0 : y, v: Math.max(0, v) };
        setOpen(false);
        return;
      }
      // Back: a fast spring, no bounce, from where it is.
      const s = spring(y, 0, v, 0.3, 0);
      a.style.translate = "";
      if (refs.scrim.current) refs.scrim.current.style.opacity = "";
      const pg = refs.page.current;
      if (pg) pg.style.transform = "";
      if (!s) return;
      a.animate([{ translate: `0 ${y}px` }, { translate: "0 0" }], s);
      refs.scrim.current?.animate([{ opacity: 1 - Math.max(0, Math.min(1, y / H())) }, { opacity: 1 }], s);
      if (pg && MOTION.sheet.scalePage) pg.animate([{ transform: `translateY(calc(var(--sheet-page-shift) * ${1 - y / H()})) scale(calc(1 - (1 - var(--sheet-page-scale)) * ${1 - y / H()}))` }, { transform: PAGE_SCALED }], { ...s, fill: "forwards" });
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
  }, [enabled]);
}
