"use client";
// The phone's notes as a card carousel (Dec 12, /proto/motion; production keeps today's single note until Adi picks).
// The current note and two neighbours on each side are real cards on one track: the finger moves the track 1:1, so
// the next or previous card's edge comes into view beside the current one, and nothing is ever blank. Three layouts:
//   A  full width: the note keeps today's width; the neighbours sit one gap away, just off screen at rest.
//   B  peek: the note narrows so `peek` px of each neighbour shows at the screen's edges at rest.
//   C  depth: B, with the neighbours scaled to `scale` and faded to `dim`, growing to full size as they reach the middle.
//
// Smooth snaps (round 3, after Adi's iPhone showed a snap freezing for a frame or two, then jumping): the motion never
// waits on React. A swipe or a chevron flies the track (motion.ts's spring, sampled into keyframes so the compositor
// runs it, starting at the release speed after a swipe; a swipe's snap may land with a little bounce, a button's never
// does), and only once it has landed does the selection change: React re-renders then, at rest. That commit moves every
// card over and the track back by as many steps in the same frame, so nothing moves on screen; the cards are keyed by
// rule, so the ones on screen are the same elements before and after (only a far neighbour is mounted, off screen). A
// chevron while it's flying adds a step to where it's going (up to two ahead), from where it is at the speed it's
// moving, with no render. A decision changes the selection itself (it moves on to the next undecided flag), so there
// the order is the other way: the commit first, then the track is shifted back (nothing moves on screen) and, once that
// commit has painted, springs to rest.
// Nothing reads layout while it moves; the track is its own layer (will-change) only while a finger is on it or it's
// moving.
//
// A swipe snaps past `distance` of a step or on a flick faster than `velocity` (px/ms over the last 100ms; not if the
// finger sat still for 90ms, or came back 10px from the furthest it reached); otherwise it springs back. At the first
// and last note the track rubber-bands (iOS's curve), and past two notes either way. A grab while it's moving catches
// it where it is. Horizontal only, decided after 10px; vertical travel stays the note's own scroll (touch-action:
// pan-y). Reduced motion: nothing moves; the notes cross-fade over 150ms.

import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { MOTION, reducedMotion, rubberBand, springFrames, currentTranslate, type Motion } from "./motion.ts";

type Item = { ruleId: string };
export type CarouselApi = { snap: (dir: 1 | -1) => void };

/** How far from the current note a card is kept mounted (and a flight can go before it commits). */
const REACH = 2;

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
  // After a decision's jump of more than REACH, the card it came from keeps a neighbour's slot until the move lands.
  const [from, setFrom] = useState<number | null>(null);
  const [fading, setFading] = useState<number | null>(null);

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
  // Each card sits at its own index's place on the track (left0 + i × step), and the track is moved back by the current
  // index: a commit changes neither, so nothing on the track is laid out or painted again (only a newly mounted far
  // card paints, off screen).
  const slot = (i: number) => left0 + i * step;

  // Everything the handlers read lives in one ref, so they're added once and a commit doesn't drop them.
  const live = useRef({ at, items, select, size, step, width });
  live.current = { at, items, select, size, step, width };
  /** The pages (notes from the current one) the track can go to: within REACH and the review. */
  const lo = () => -Math.min(REACH, live.current.at);
  const hi = () => Math.min(REACH, live.current.items.length - 1 - live.current.at);

  // The track's place: `x` is where it was last put (or where a flight ends); `flight` is the move under way, to page
  // `n` (x = -n × step), with its sampled spring, so a chevron mid-flight can carry on at the speed it's moving.
  const x = useRef(0);
  const flight = useRef<{ anim: Animation; n: number; f: NonNullable<ReturnType<typeof springFrames>> } | null>(null);
  const commitAt = useRef<number | null>(null);
  const starter = useRef(0);

  // Depth (C): each card's scale and opacity for a track at `tx`. Arithmetic only: the slots' places are known.
  const depthStyles = useCallback((tx: number) => {
    const s = live.current.size;
    const t = track.current;
    if (!s || !t || MOTION.note.mode !== "C") return null;
    const middle = s.vw / 2;
    return [...t.querySelectorAll<HTMLElement>("[data-slot]")].map((el) => {
      const center = s.left + Number(el.dataset.left) - live.current.at * live.current.step + tx + live.current.width / 2;
      const d = Math.min(1, Math.abs(center - middle) / live.current.step);
      return { el, origin: center < middle ? "right center" : "left center", scale: 1 - (1 - MOTION.note.scale) * d, opacity: 1 - (1 - MOTION.note.dim) * d };
    });
  }, []);

  const layer = (on: boolean) => {
    if (track.current) track.current.style.willChange = on ? "transform" : "";
  };

  /** The track's transform for an offset `tx` from the current note's place. */
  const tf = (tx: number) => `translate3d(${tx - live.current.at * live.current.step}px,0,0)`;

  /** Put the track at `tx` now (and the depth cards to match), stopping any flight. */
  const place = useCallback(
    (tx: number) => {
      const t = track.current;
      if (!t) return;
      if (flight.current) {
        flight.current.anim.cancel();
        flight.current = null;
      }
      const slots = t.querySelectorAll<HTMLElement>("[data-slot]");
      slots.forEach((el) => el.getAnimations().forEach((a) => a.cancel()));
      x.current = tx;
      t.style.transform = tf(tx);
      const ds = depthStyles(tx);
      slots.forEach((el) => {
        const d = ds?.find((s) => s.el === el);
        el.style.transformOrigin = d ? d.origin : "";
        el.style.transform = d ? `scale(${d.scale})` : "";
        el.style.opacity = d ? String(d.opacity) : "";
      });
    },
    [depthStyles],
  );

  /** Where the track is on screen now and how fast it's moving (px/ms): from the flight's own samples, so no read
   *  waits on the compositor; a style read only if there's no flight to go by. */
  const now = () => {
    const fl = flight.current;
    if (!fl) return { x: x.current, v: 0 };
    const t = Number(fl.anim.currentTime ?? 0);
    const { values, duration } = fl.f;
    const n = values.length - 1;
    const pos = Math.max(0, Math.min(n, (t / duration) * n));
    const i = Math.min(n - 1, Math.floor(pos));
    const v = (values[i + 1] - values[i]) / (duration / n);
    const at = values[i] + (values[i + 1] - values[i]) * (pos - i);
    return { x: Number.isFinite(at) ? at : track.current ? currentTranslate(track.current, "x") : x.current, v: Number.isFinite(v) ? v : 0 };
  };

  /** Make the move to `at + n` the selection now, with the track at `trackX` (a commit at rest moves nothing). */
  const commit = useCallback((n: number, trackX: number) => {
    if (!n) return;
    commitAt.current = trackX;
    flushSync(() => live.current.select(live.current.at + n));
  }, []);

  /** Fly the track from `fromX` to page `n` on the spring; once it lands, commit the move. Keyframes: the compositor
   *  runs it. */
  const fly = useCallback(
    (fromX: number, n: number, v: number, bounce: number, response: number, onLand?: () => void) => {
      const t = track.current;
      if (!t) return;
      const toX = -n * live.current.step;
      const land = () => {
        layer(false);
        commit(n, toX);
        onLand?.();
      };
      place(fromX);
      const f = springFrames(fromX, toX, v, response, bounce);
      if (!f) {
        place(toX);
        return land();
      }
      layer(true);
      const anim = t.animate(
        f.values.map((val, i) => ({ transform: tf(val), offset: f.offsets[i] })),
        { duration: f.duration, easing: "linear" },
      );
      // Moving already (a release, or a chevron while it flies): it carries on from the frame on screen, so the first
      // new frame is a frame further on, not a repeat of the last one.
      if (v) anim.startTime = document.timeline.currentTime;
      // C: the cards grow and fade on the same frames, each its own compositor animation.
      const first = depthStyles(fromX);
      if (first) {
        const per = f.values.map((val) => depthStyles(val)!);
        first.forEach((d, j) => {
          d.el.style.transformOrigin = d.origin;
          d.el.animate(
            per.map((ds, i) => ({ transform: `scale(${ds[j].scale})`, opacity: ds[j].opacity, offset: f.offsets[i] })),
            { duration: f.duration, easing: "linear" },
          );
        });
      }
      x.current = toX;
      flight.current = { anim, n, f };
      anim.onfinish = () => {
        if (flight.current?.anim !== anim) return;
        flight.current = null;
        place(toX);
        land();
      };
    },
    [place, depthStyles, commit],
  );

  /** A chevron: one more note that way, from wherever the track is going (up to REACH before it commits). */
  const snap = useCallback(
    (dir: 1 | -1) => {
      if (!track.current) return;
      cancelAnimationFrame(starter.current);
      const fl = flight.current;
      const target = (fl ? fl.n : 0) + dir;
      if (target < lo() || target > hi()) return;
      if (reducedMotion()) return commit(target, 0);
      const { x: cur, v } = now();
      fly(cur, target, v, 0, MOTION.note.response);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [commit, fly],
  );
  useImperativeHandle(api, () => ({ snap }), [snap]);

  // Every change of selection. Our own commit: the track's offset takes the steps the index took, so its transform, and
  // everything on screen, stays put. Anything else (a decision moving on): the offset keeps the old note where it was,
  // then springs to rest once the commit has painted (so a long paint doesn't eat the start of the spring).
  const shown = useRef(at);
  const itemsWere = useRef(items);
  useLayoutEffect(() => {
    const was = shown.current;
    shown.current = at;
    const sameItems = itemsWere.current === items;
    itemsWere.current = items;
    if (was === at || !track.current || !size) return;
    const own = commitAt.current;
    commitAt.current = null;
    if (own !== null) {
      setFrom(null);
      if (!reducedMotion()) return place(own + (at - was) * step);
      place(0);
      setFading(was);
      return;
    }
    if (!sameItems) return place(0);
    const far = Math.abs(at - was) > REACH;
    // A far jump: the card it came from takes the neighbour's slot on its side, one step away.
    const shift = far ? Math.sign(at - was) : at - was;
    const x0 = now().x + shift * step;
    if (far) setFrom(was);
    if (reducedMotion()) {
      place(0);
      setFading(was);
      return;
    }
    place(x0);
    layer(true);
    cancelAnimationFrame(starter.current);
    // Two frames on: the first paints what the commit changed (the decided button, a newly mounted card), which can
    // take a while; a spring started before that paint would show up already partway.
    starter.current = requestAnimationFrame(() => {
      starter.current = requestAnimationFrame(() => fly(x0, 0, 0, 0, MOTION.note.response, () => setFrom(null)));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, items, size, step, place, fly]);

  // A new layout or size: the cards' places change; the track goes to rest.
  useLayoutEffect(() => {
    if (!flight.current) place(0);
  }, [place, size, step, m.mode, m.scale, m.dim]);

  // Reduced motion: the old note fades out over the new one in the middle, 150ms.
  useLayoutEffect(() => {
    if (fading === null || !track.current) return;
    const old = track.current.querySelector<HTMLElement>("[data-fading]");
    const cur = track.current.querySelector<HTMLElement>("[data-live]");
    cur?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: "ease-out" });
    const a = old?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, easing: "ease-out", fill: "forwards" });
    if (a) a.onfinish = () => setFading(null);
    else setFading(null);
  }, [fading]);

  // The finger drives the track. Added once; everything they read is in `live`.
  useEffect(() => {
    const node = frame.current;
    const t = track.current;
    if (!node || !t) return;
    let id: number | null = null;
    let x0 = 0;
    let y0 = 0;
    let base = 0;
    let dx = 0;
    let furthest = 0;
    let axis: "x" | "y" | null = null;
    let moved = false;
    let samples: { t: number; x: number }[] = [];
    // Where the finger puts the track: 1:1 between the first and last pages it can reach, rubber-banded past them.
    const follow = (to: number) => {
      const { step: s, width: w } = live.current;
      const min = -hi() * s;
      const max = -lo() * s;
      return to > max ? max + rubberBand(to - max, w) : to < min ? min + rubberBand(to - min, w) : to;
    };
    const down = (e: PointerEvent) => {
      // Any press starts fresh: only the click that ends a drag is swallowed.
      if (id === null) moved = false;
      if (e.pointerType === "mouse" || id !== null) return;
      id = e.pointerId;
      x0 = e.clientX;
      y0 = e.clientY;
      axis = null;
      dx = 0;
      samples = [{ t: e.timeStamp, x: e.clientX }];
      cancelAnimationFrame(starter.current);
      layer(true);
      // A grab while it's moving catches it where it is.
      base = now().x;
      if (flight.current) place(base);
      furthest = 0;
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      dx = e.clientX - x0;
      const dy = e.clientY - y0;
      if (!axis) {
        if (Math.hypot(dx, dy) < 10) return;
        axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
        if (axis === "y") {
          id = null;
          const s = live.current.step;
          if (base) fly(base, Math.max(lo(), Math.min(hi(), Math.round(-base / s))), 0, 0, Math.min(0.3, MOTION.note.response));
          else layer(false);
          return;
        }
        moved = true;
        try {
          node.setPointerCapture(e.pointerId);
        } catch {
          // The moves still reach the frame while the finger stays on it.
        }
      }
      samples.push({ t: e.timeStamp, x: e.clientX });
      while (samples.length > 2 && e.timeStamp - samples[0].t > 100) samples.shift();
      furthest = Math.max(furthest, Math.abs(dx));
      if (reducedMotion()) return;
      place(follow(base + dx));
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = null;
      if (axis !== "x") {
        if (!flight.current) layer(false);
        return;
      }
      const s = live.current.step;
      const last = samples[samples.length - 1];
      const recent = samples.filter((p) => e.timeStamp - p.t <= 100);
      const v = e.timeStamp - last.t > 90 || recent.length < 2 ? 0 : (recent[recent.length - 1].x - recent[0].x) / Math.max(1, recent[recent.length - 1].t - recent[0].t);
      // Pages: where the drag started (the nearest page to where it caught the track) and where the finger left it.
      const start = Math.round(-base / s);
      const page = -(base + dx) / s;
      const backedOff = furthest - Math.abs(dx) > 10;
      let n = start;
      if (!backedOff) {
        if (Math.abs(v) > MOTION.note.velocity && Math.sign(v) === Math.sign(dx)) n = v < 0 ? Math.floor(page) + 1 : Math.ceil(page) - 1;
        else if (Math.abs(page - start) > MOTION.note.distance) n = start + Math.sign(page - start) * Math.max(1, Math.round(Math.abs(page - start)));
      }
      n = Math.max(lo(), Math.min(hi(), n));
      if (reducedMotion()) return commit(n, 0);
      const toward = Math.sign(-n * s - x.current) === Math.sign(v);
      if (n !== start) fly(x.current, n, toward ? v : 0, MOTION.note.bounce, MOTION.note.response);
      else fly(x.current, n, v, 0, Math.min(0.3, MOTION.note.response));
    };
    const cancel = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = null;
      if (axis === "x") fly(x.current, Math.max(lo(), Math.min(hi(), Math.round(-x.current / live.current.step))), 0, 0, Math.min(0.3, MOTION.note.response));
      else if (!flight.current) layer(false);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place, fly, commit]);

  // The cards: the current one and REACH neighbours each side (after a far jump, the card it came from keeps the
  // neighbour's slot on its side until it lands).
  const slots: { i: number; k: number }[] = [];
  for (let k = -REACH; k <= REACH; k++) {
    const i = from !== null && k === Math.sign(from - at) ? from : at + k;
    if (i >= 0 && i < items.length && size) slots.push({ i, k });
  }
  if (!size) slots.push({ i: at, k: 0 });
  if (fading !== null && !slots.some((s) => s.i === fading)) slots.push({ i: fading, k: 0 });
  // Never two of one card (a far jump's card could also be a neighbour two away).
  const seen = new Set<number>();
  const unique = slots.filter((s) => (seen.has(s.i) ? false : (seen.add(s.i), true)));

  return (
    <div ref={frame} className="relative min-h-0 flex-1 touch-pan-y">
      <div ref={track} className="absolute inset-0">
        {unique.map(({ i, k }) => {
          const isLive = k === 0 && i === at;
          const isFading = i === fading;
          const left = isFading ? slot(at) : slot(from !== null && i === from ? at + k : i);
          return (
            <div
              key={items[i].ruleId}
              data-slot=""
              data-left={left}
              data-live={isLive ? "" : undefined}
              data-fading={isFading ? "" : undefined}
              aria-hidden={isLive ? undefined : true}
              inert={!isLive || undefined}
              className={`absolute inset-y-0 flex ${isFading ? "z-10" : ""}`}
              style={size ? { left, width } : { left: 0, right: 0 }}
            >
              {card(items[i], isLive)}
            </div>
          );
        })}
      </div>
    </div>
  );
}
