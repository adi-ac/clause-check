"use client";
// The phone's notes as a card carousel (Dec 12, /proto/motion; production keeps today's single note until Adi picks).
// The current note and its neighbours are real cards on one track: the finger moves the track 1:1, so the next or
// previous card's edge comes into view beside the current one, and nothing is ever blank. Three layouts:
//   A  full width: the note keeps today's width; the neighbours sit one gap away, just off screen at rest.
//   B  peek: the note narrows so `peek` px of each neighbour shows at the screen's edges at rest.
//   C  depth: B, with the neighbours scaled to `scale` and faded to `dim`, growing to full size as they reach the middle.
// One snap for every move (a swipe, a chevron, a decision moving on): the selection changes, the track is shifted by one
// step so nothing moves on screen in that frame, then it springs to rest (motion.ts's spring), starting at the release
// speed after a swipe (a swipe's snap may land with a little bounce; a button's never does). A swipe snaps past
// `distance` of a step or on a flick faster than `velocity` (px/ms over the last 100ms; not if the finger sat still for
// 90ms, or came back 10px from the furthest it reached); otherwise it springs back. At the first and last note the
// track rubber-bands (iOS's curve). A grab while it's moving catches it where it is. Horizontal only, decided after
// 10px; vertical travel stays the note's own scroll (touch-action: pan-y). Reduced motion: nothing moves; the notes
// cross-fade over 150ms.

import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { MOTION, reducedMotion, rubberBand, spring, currentTranslate, type Motion } from "./motion.ts";

type Item = { ruleId: string };
export type CarouselApi = { snap: (dir: 1 | -1) => void };

export function NoteCarousel<T extends Item>({
  items,
  at,
  select,
  motion,
  card,
  api,
}: {
  items: T[];
  at: number;
  select: (i: number) => void;
  motion: Motion;
  card: (item: T, live: boolean) => React.ReactNode;
  api: React.RefObject<CarouselApi | null>;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; left: number; vw: number } | null>(null);
  // While a move is landing, the card it came from keeps its slot beside the new one (it may not be the neighbour).
  const [from, setFrom] = useState<number | null>(null);
  const [fading, setFading] = useState<number | null>(null);
  const pending = useRef<{ x: number; v: number; swipe: boolean } | null>(null);
  const start = useRef(0);
  const shown = useRef(at);

  useLayoutEffect(() => {
    const el = frame.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, left: el.getBoundingClientRect().left, vw: window.innerWidth });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const m = motion.note;
  const peek = m.mode !== "A";
  const width = size ? (peek ? size.vw - 2 * (m.peek + m.gap) : size.w) : 0;
  const step = width + m.gap;
  const left0 = size ? (peek ? (size.vw - width) / 2 - size.left : 0) : 0;
  const slot = (k: number) => left0 + k * step;

  // Depth (C): each card's scale and opacity from its distance to the middle, every frame it moves.
  const depth = useCallback(() => {
    const t = track.current;
    if (!t || !size) return;
    const x = currentTranslate(t, "x");
    const middle = size.vw / 2;
    for (const el of t.querySelectorAll<HTMLElement>("[data-slot]")) {
      if (MOTION.note.mode !== "C") {
        el.style.transform = "";
        el.style.opacity = "";
        continue;
      }
      const center = size.left + Number(el.dataset.left) + x + width / 2;
      const d = Math.min(1, Math.abs(center - middle) / step);
      el.style.transformOrigin = center < middle ? "right center" : "left center";
      el.style.transform = `scale(${1 - (1 - MOTION.note.scale) * d})`;
      el.style.opacity = String(1 - (1 - MOTION.note.dim) * d);
    }
  }, [size, step, width]);
  const loop = useRef(0);
  const run = useCallback(() => {
    cancelAnimationFrame(loop.current);
    const tick = () => {
      depth();
      if (track.current?.getAnimations().length || dragging.current) loop.current = requestAnimationFrame(tick);
    };
    tick();
  }, [depth]);
  useLayoutEffect(() => depth(), [depth, at, from, m.mode, m.scale, m.dim]);

  const settle = useCallback(
    (x: number, v: number, bounce: number, response: number, done?: () => void) => {
      const t = track.current;
      if (!t) return;
      t.getAnimations().forEach((a) => a.cancel());
      t.style.transform = "";
      const s = spring(x, 0, v, response, bounce);
      if (!s) {
        done?.();
        return run();
      }
      const a = t.animate([{ transform: `translate3d(${x}px,0,0)` }, { transform: "translate3d(0,0,0)" }], s);
      a.onfinish = () => done?.();
      run();
    },
    [run],
  );

  // Every move: shift the track by one step the other way so nothing moves on screen, then spring it to rest.
  useLayoutEffect(() => {
    const was = shown.current;
    shown.current = at;
    if (was === at || !track.current || !size) return;
    const dir: 1 | -1 = at > was ? 1 : -1;
    const p = pending.current;
    pending.current = null;
    const x0 = (p ? p.x : currentTranslate(track.current, "x")) + dir * step;
    setFrom(Math.abs(at - was) > 1 ? was : null);
    if (reducedMotion()) {
      track.current.getAnimations().forEach((a) => a.cancel());
      track.current.style.transform = "";
      setFading(was);
      return;
    }
    // Placed now, sprung from the next frame: rendering the new neighbours can take a while, and a spring created in
    // this task would count that time and show up already partway (a jump from where the finger let go).
    const t = track.current;
    t.getAnimations().forEach((a) => a.cancel());
    t.style.transform = `translate3d(${x0}px,0,0)`;
    depth();
    cancelAnimationFrame(start.current);
    start.current = requestAnimationFrame(() => settle(x0, p?.v ?? 0, p?.swipe ? MOTION.note.bounce : 0, MOTION.note.response, () => setFrom(null)));
  }, [at, size, step, settle, depth]);

  // Reduced motion: the old note fades out over the new one in the middle, 150ms.
  useLayoutEffect(() => {
    if (fading === null || !track.current) return;
    const old = track.current.querySelector<HTMLElement>("[data-fading]");
    const live = track.current.querySelector<HTMLElement>("[data-live]");
    live?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: "ease-out" });
    const a = old?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, easing: "ease-out", fill: "forwards" });
    if (a) a.onfinish = () => setFading(null);
    else setFading(null);
  }, [fading]);

  const can = useCallback((dir: 1 | -1) => at + dir >= 0 && at + dir < items.length, [at, items.length]);
  useImperativeHandle(api, () => ({
    snap: (dir) => {
      if (!can(dir) || !track.current) return;
      pending.current = { x: currentTranslate(track.current, "x"), v: 0, swipe: false };
      select(at + dir);
    },
  }), [at, can, select]);

  // The finger drives the track.
  const dragging = useRef(false);
  useEffect(() => {
    const node = frame.current;
    const t = track.current;
    if (!node || !t) return;
    let id: number | null = null;
    let x0 = 0;
    let y0 = 0;
    let base = 0;
    let x = 0;
    let furthest = 0;
    let axis: "x" | "y" | null = null;
    let moved = false;
    let samples: { t: number; x: number }[] = [];
    const place = (v: number) => {
      t.style.transform = `translate3d(${v}px,0,0)`;
    };
    const down = (e: PointerEvent) => {
      if (e.pointerType === "mouse" || id !== null) return;
      id = e.pointerId;
      x0 = e.clientX;
      y0 = e.clientY;
      axis = null;
      moved = false;
      furthest = 0;
      samples = [{ t: e.timeStamp, x: e.clientX }];
      // A grab while it's moving catches it where it is.
      cancelAnimationFrame(start.current);
      base = currentTranslate(t, "x");
      if (t.getAnimations().length) {
        t.getAnimations().forEach((a) => a.cancel());
        place(base);
      }
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      const dx = e.clientX - x0;
      const dy = e.clientY - y0;
      if (!axis) {
        if (Math.hypot(dx, dy) < 10) return;
        axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
        if (axis === "y") {
          id = null;
          if (base) settle(base, 0, 0, MOTION.note.response);
          return;
        }
        moved = true;
        dragging.current = true;
        try {
          node.setPointerCapture(e.pointerId);
        } catch {
          // The moves still reach the frame while the finger stays on it.
        }
        run();
      }
      samples.push({ t: e.timeStamp, x: e.clientX });
      while (samples.length > 2 && e.timeStamp - samples[0].t > 100) samples.shift();
      x = base + dx;
      furthest = Math.max(furthest, Math.abs(x));
      if (reducedMotion()) return;
      const dir: 1 | -1 = x < 0 ? 1 : -1;
      place(can(dir) ? x : rubberBand(x, width));
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = null;
      dragging.current = false;
      if (axis !== "x") return;
      const shownX = reducedMotion() ? 0 : currentTranslate(t, "x");
      const last = samples[samples.length - 1];
      const recent = samples.filter((s) => e.timeStamp - s.t <= 100);
      const v = e.timeStamp - last.t > 90 || recent.length < 2 ? 0 : (recent[recent.length - 1].x - recent[0].x) / Math.max(1, recent[recent.length - 1].t - recent[0].t);
      const dir: 1 | -1 = x < 0 ? 1 : -1;
      const far = Math.abs(x) > step * MOTION.note.distance;
      const flick = Math.abs(v) > MOTION.note.velocity && Math.sign(v) === Math.sign(x);
      const backedOff = furthest - Math.abs(x) > 10;
      if (can(dir) && !backedOff && (far || flick)) {
        pending.current = { x: shownX, v: Math.sign(v) === Math.sign(x) ? v : 0, swipe: true };
        select(at + dir);
        return;
      }
      settle(shownX, v, 0, Math.min(0.3, MOTION.note.response));
    };
    const cancel = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = null;
      dragging.current = false;
      if (axis === "x") settle(currentTranslate(t, "x"), 0, 0, Math.min(0.3, MOTION.note.response));
    };
    const click = (e: MouseEvent) => {
      if (!moved) return;
      moved = false;
      e.preventDefault();
      e.stopPropagation();
    };
    node.addEventListener("pointerdown", down);
    node.addEventListener("pointermove", move);
    node.addEventListener("pointerup", up);
    node.addEventListener("pointercancel", cancel);
    node.addEventListener("click", click, true);
    return () => {
      node.removeEventListener("pointerdown", down);
      node.removeEventListener("pointermove", move);
      node.removeEventListener("pointerup", up);
      node.removeEventListener("pointercancel", cancel);
      node.removeEventListener("click", click, true);
    };
  }, [at, can, select, settle, run, step, width]);

  // The cards: the current one and its neighbours (the card a move came from keeps its slot until it lands).
  const slots: { i: number; k: number }[] = [];
  const side = (k: -1 | 1) => (from !== null && Math.sign(at - from) === -k ? from : at + k);
  for (const k of [-1, 0, 1] as const) {
    const i = k === 0 ? at : side(k);
    if (i >= 0 && i < items.length && size) slots.push({ i, k });
  }
  if (!size) slots.push({ i: at, k: 0 });
  if (fading !== null && !slots.some((s) => s.i === fading)) slots.push({ i: fading, k: 0 });

  return (
    <div ref={frame} className="relative min-h-0 flex-1 touch-pan-y">
      <div ref={track} className="absolute inset-0 will-change-transform">
        {slots.map(({ i, k }) => {
          const live = k === 0 && i === at;
          const isFading = i === fading;
          return (
            <div
              key={items[i].ruleId}
              data-slot=""
              data-left={isFading ? slot(0) : slot(k)}
              data-live={live ? "" : undefined}
              data-fading={isFading ? "" : undefined}
              aria-hidden={live ? undefined : true}
              inert={!live || undefined}
              className={`absolute inset-y-0 flex ${isFading ? "z-10" : ""} ${motion.note.mode === "C" ? "will-change-[transform,opacity]" : ""}`}
              style={size ? { left: isFading ? slot(0) : slot(k), width } : { left: 0, right: 0 }}
            >
              {card(items[i], live)}
            </div>
          );
        })}
      </div>
    </div>
  );
}
