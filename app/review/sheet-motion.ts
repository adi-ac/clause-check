"use client";
// The phone's contract sheet as an iOS sheet (Dec 12, /proto/motion, MOTION.sheet.mode "ios"; production keeps today's).
// Entry and exit on a critically damped spring (motion.ts's springFrames, SwiftUI's .smooth: no bounce; Adi's pick
// response 0.3s in and 0.5s out), sampled once a frame into keyframes, so the compositor runs it. Everything else is a
// function of where the sheet is, on the same frames, so it all lands together: the scrim's opacity, the page behind
// (when it scales) and, with MOTION.sheet.contentFade, the sheet's contents (header, title, contract), which fade out as
// it closes: in step with it ("same", gone as it lands) or quicker ("early", gone once it has travelled `fadeBy` of the
// way). A move that starts mid-way (closing while it opens, a release after a drag) starts from where the sheet is, at
// the speed it was moving.
//   Drag to dismiss (MOTION.sheet.drag): a touch that pulls down while the contract is at its top (and has been for
//   100ms, so a fast scroll that reaches the top doesn't carry on into a dismiss) moves the sheet 1:1, and the scrim,
//   page and contents with it; pulled up past its open place it gives with capped tension. Let go past a quarter of its
//   height or with a downward flick (0.5px/ms over the last 100ms, unless the finger sat still 90ms or came back 10px),
//   it closes on the exit spring from where it is at the finger's speed; otherwise it springs back (0.3s, no bounce).
//   Touch events, not pointer events, so it can take over from the contract's own scroll (preventDefault on touchmove).
//   Page behind (MOTION.sheet.scalePage): it scales to --sheet-page-scale and moves --sheet-page-shift down with
//   --sheet-page-radius corners on a backdrop (sheet-backdrop), as an iOS page sheet's presenting view does.
// Reduced motion: no slide or scale; the sheet and the scrim fade over 200ms.

import { useLayoutEffect, useRef } from "react";
import { MOTION, capped, currentTranslate, reducedMotion, springFrames } from "./motion.ts";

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
    if (first.current) {
      first.current = false;
      return;
    }
    if (!enabled || !a) return;
    const r = rig(a, refs.scrim.current, refs.page.current);
    const h = handoff.current;
    handoff.current = null;
    const running = a.getAnimations().length > 0;
    const fromY = h ? h.y : running ? currentTranslate(a, "y") : open ? r.H : 0;
    // Opening while the contents are partway faded (a close turned round): they come back from there.
    const fromContent = running && r.content[0] ? Number(getComputedStyle(r.content[0]).opacity) : 1;
    r.stop();
    if (reducedMotion()) {
      a.animate([{ opacity: open ? 0 : 1 }, { opacity: open ? 1 : 0 }], { duration: 200, easing: "ease-out" });
      refs.scrim.current?.animate([{ opacity: open ? 0 : 1 }, { opacity: open ? 1 : 0 }], { duration: 200, easing: "ease-out" });
      return;
    }
    r.run(fromY, open ? 0 : r.H, h?.v ?? 0, open ? MOTION.sheet.response : MOTION.sheet.exitResponse, fromContent);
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
    let r: ReturnType<typeof rig> | null = null;
    let y = 0;
    let furthest = 0;
    let samples: { t: number; y: number }[] = [];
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
          r = rig(a, refs.scrim.current, refs.page.current);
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
      // Back: a fast spring, no bounce, from where it is.
      r.clear();
      r.run(y, 0, v, 0.3, null);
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

/** The sheet and everything that follows it, as functions of the sheet's place `y` (0 open, H closed). Reads layout
 *  and styles once, when made (at a toggle or a drag's start), never per frame. */
function rig(a: HTMLElement, scrim: HTMLElement | null, page: HTMLElement | null) {
  const H = a.offsetHeight + 64;
  const content = [...a.querySelectorAll<HTMLElement>("[data-sheet-content]")];
  const pcs = page ? getComputedStyle(page) : null;
  const scale = pcs ? parseFloat(pcs.getPropertyValue("--sheet-page-scale")) || 0.92 : 1;
  const shift = pcs ? parseFloat(pcs.getPropertyValue("--sheet-page-shift")) || 0 : 0;
  const scalePage = !!page && MOTION.sheet.scalePage;
  const fade = MOTION.sheet.contentFade;
  const fadeBy = fade === "early" ? MOTION.sheet.fadeBy : 1;
  const p = (y: number) => Math.max(0, Math.min(1, 1 - y / H));
  const pageAt = (y: number) => `translateY(${shift * p(y)}px) scale(${1 - (1 - scale) * p(y)})`;
  const contentAt = (y: number) => Math.max(0, Math.min(1, 1 - (1 - p(y)) / fadeBy));
  const all = () => [a, scrim, page, ...content].filter(Boolean) as HTMLElement[];
  const clear = () => {
    a.style.translate = "";
    if (scrim) scrim.style.opacity = "";
    if (page) page.style.transform = "";
    content.forEach((el) => (el.style.opacity = ""));
  };

  return {
    H,
    content,
    clear,
    /** Stop whatever is running, everything left as CSS has it. */
    stop() {
      all().forEach((el) => el.getAnimations().forEach((x) => x.cancel()));
      clear();
    },
    /** Follow a finger: everything at `y` now. */
    show(y: number) {
      a.style.translate = `0 ${y}px`;
      if (scrim) scrim.style.opacity = String(p(y));
      if (scalePage && page) {
        page.dataset.scaled = "";
        page.style.transform = pageAt(y);
      }
      if (fade !== "off") content.forEach((el) => (el.style.opacity = String(contentAt(y))));
    },
    /** Spring from `fromY` to `toY` at `v` px/ms. Opening, the contents rise from `contentFrom` (their opacity now; null:
     *  where a drag left them) to 1 on the same frames, so from closed they're simply there; closing, they follow the
     *  sheet's place. */
    run(fromY: number, toY: number, v: number, response: number, contentFrom: number | null) {
      const f = springFrames(fromY, toY, v, response, 0);
      if (!f) return;
      const opts = { duration: f.duration, easing: "linear" };
      const kf = (fn: (y: number) => Keyframe) => f.values.map((y, i) => ({ ...fn(y), offset: f.offsets[i] }));
      a.animate(kf((y) => ({ translate: `0 ${y}px` })), opts);
      scrim?.animate(kf((y) => ({ opacity: p(y) })), opts);
      if (scalePage && page) {
        page.dataset.scaled = "";
        const pa = page.animate(kf((y) => ({ transform: pageAt(y) })), { ...opts, fill: toY === 0 ? "forwards" : "none" });
        if (toY !== 0) pa.onfinish = () => delete page.dataset.scaled;
      } else if (page) delete page.dataset.scaled;
      if (fade === "off") return;
      if (toY < fromY) {
        const c0 = contentFrom ?? contentAt(fromY);
        if (c0 >= 1) return;
        const span = fromY - toY;
        content.forEach((el) => el.animate(kf((y) => ({ opacity: c0 + (1 - c0) * Math.min(1, (fromY - y) / span) })), opts));
      } else content.forEach((el) => el.animate(kf((y) => ({ opacity: contentAt(y) })), opts));
    },
  };
}
