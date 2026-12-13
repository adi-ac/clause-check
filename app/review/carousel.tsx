"use client";
// The phone's notes as a card carousel (Adi's pick, Dec 13, from /proto/motion; docs/decisions/2026-12-12-motion.md).
// The current note and two neighbours on each side are real full-width cards on one track, --note-card-gap (14px)
// apart: the finger moves the track 1:1, so the next or previous card's edge comes into view beside the current one,
// and nothing is ever blank.
//
// Smooth snaps (Dec 12, after Adi's iPhone showed a snap freezing for a frame or two, then jumping): the motion never
// waits on React. A swipe or a chevron flies the track (a --motion-note spring, 0.45s, sampled into keyframes so the
// compositor runs it, starting at the release speed after a swipe; a swipe's snap lands with --motion-note-bounce, 0.1,
// a button's never bounces), and only once it has landed does the selection change: React re-renders then, at rest.
// Each card sits at its own index's place and the track's transform takes the index, so that commit moves and repaints
// nothing; the cards are keyed by rule, so the ones on screen are the same elements before and after (only a far
// neighbour is mounted, off screen). A chevron while it's flying adds a step to where it's going (up to two ahead),
// from where it is at the speed it's moving, with no render. A decision changes the selection itself (it moves on to
// the next undecided flag), so there the order is the other way: the commit first, then the track is shifted back
// (nothing moves on screen) and, once that commit has painted, springs to rest. Nothing reads layout while it moves;
// the track is its own layer (will-change) only while a finger is on it or it's moving.
//
// The gesture (Dec 13, after it stuck on notes whose body scrolls): touch events, decided once after AXIS_LOCK (8px):
// mostly sideways, the touch is the carousel's to the end (touchmove is non-passive and calls preventDefault, so
// nothing scrolls under it); mostly up or down, it's the note's scroll and the carousel lets go. The note's scroller,
// the card and the track are touch-action: pan-y, so the browser never claims a sideways pan (it did on a note whose
// body scrolls: the scroller, a scroll container of its own, had touch-action auto, and Safari cancelled the pointer
// partway). A touchcancel finishes the move like a lift. Where a release goes is decided like iOS paging (Dec 13,
// motion.ts's decideSnap): its velocity over the last 80ms of moves (releaseVelocity, from the last move that went
// anywhere), carried --motion-snap-projection (200ms) ahead, and the card nearest that point, one at most; past
// --motion-snap-distance (30%) or on a flick faster than --motion-snap-velocity (0.5px/ms) it goes on all the same;
// otherwise it springs back (--motion-note-back, 0.3s). At the first and last note the track rubber-bands (iOS's
// curve), and past two notes either way. /review?debug=swipe shows each gesture and what was decided (swipeDebug). A grab while it's moving catches it where it is. Reduce motion: nothing moves; the notes cross-fade over
// --motion-note-fade (150ms).

import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { decideSnap, motionRoles, reducedMotion, releaseVelocity, rubberBand, springFrames, currentTranslate } from "./motion.ts";

type Item = { ruleId: string };
export type CarouselApi = { snap: (dir: 1 | -1) => void };

/** How far from the current note a card is kept mounted (and a flight can go before it commits). */
const REACH = 2;
/** A touch's direction is decided once, after this many px. */
const AXIS_LOCK = 8;
type DebugRow = { start: number; axis: string; max: number; release: number; v: string; projected: string; decision: string; cancel: string; committed: string; flight: string };

/** ?debug=swipe (phones only): a panel over the page keeping the last 10 gestures, each with what the carousel saw and
 *  decided. Written straight into the DOM, so it never re-renders React during a move. Off unless the flag is set. */
function swipeDebug() {
  if (typeof window === "undefined" || new URLSearchParams(location.search).get("debug") !== "swipe") return null;
  const panel = document.createElement("div");
  panel.setAttribute("aria-hidden", "true");
  panel.className = "pointer-events-none fixed inset-x-2 top-[calc(env(safe-area-inset-top,0px)+4px)] z-50 max-h-[55vh] overflow-hidden rounded-note border border-card-edge bg-surface/95 p-2 font-mono text-[10px] leading-[1.35] text-ink shadow-card";
  panel.textContent = "debug=swipe: swipe a note";
  document.body.appendChild(panel);
  const rows: (DebugRow & { n: number; at: string })[] = [];
  let n = 0;
  return {
    add(r: DebugRow) {
      n++;
      rows.unshift({ ...r, n, at: new Date().toLocaleTimeString([], { hour12: false }) });
      rows.length = Math.min(rows.length, 10);
      panel.replaceChildren(
        ...rows.map((x) => {
          const el = document.createElement("div");
          el.className = "border-b border-line py-0.5 last:border-0";
          el.textContent =
            `#${x.n} ${x.at} committed ${x.committed} · in flight ${x.flight} · start x ${Math.round(x.start)} · axis ${x.axis} · max ${x.max} · release ${x.release} · v ${x.v} · ` +
            `projected ${x.projected} · ${x.decision}${x.cancel ? ` · ${x.cancel} fired` : " · no cancel"}`;
          return el;
        }),
      );
    },
    remove: () => panel.remove(),
  };
}

export function NoteCarousel<T extends Item>({
  items,
  at,
  select,
  card,
  api,
}: {
  items: T[];
  at: number;
  select: (i: number) => void;
  card: (item: T, live: boolean) => React.ReactNode;
  api: React.RefObject<CarouselApi | null>;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number } | null>(null);
  // After a decision's jump of more than REACH, the card it came from keeps a neighbour's slot until the move lands.
  const [from, setFrom] = useState<number | null>(null);
  const [fading, setFading] = useState<number | null>(null);

  useLayoutEffect(() => {
    const el = frame.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const width = size ? size.w : 0;
  const step = size ? width + motionRoles().noteGap : 0;
  // Each card sits at its own index's place on the track (i × step), and the track is moved back by the current index:
  // a commit changes neither, so nothing on the track is laid out or painted again (only a newly mounted far card
  // paints, off screen).
  const slot = (i: number) => i * step;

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

  const layer = (on: boolean) => {
    if (track.current) track.current.style.willChange = on ? "transform" : "";
  };

  /** The track's transform for an offset `tx` from the current note's place. */
  const tf = (tx: number) => `translate3d(${tx - live.current.at * live.current.step}px,0,0)`;

  /** Put the track at `tx` now, stopping any flight. */
  const place = useCallback(
    (tx: number) => {
      const t = track.current;
      if (!t) return;
      if (flight.current) {
        flight.current.anim.cancel();
        flight.current = null;
      }
      x.current = tx;
      t.style.transform = tf(tx);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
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
      x.current = toX;
      flight.current = { anim, n, f };
      anim.onfinish = () => {
        if (flight.current?.anim !== anim) return;
        flight.current = null;
        place(toX);
        land();
      };
    },
    [place, commit],
  );

  /** A chevron: one more note that way, from wherever the track is going (up to REACH before it commits). */
  /** The move under way becomes the selection now (its target), the track kept where it is on screen. Used when a
   *  finger catches a snap, and when a chevron would go past the mounted cards: either way the next move is measured
   *  from where the last one was going, and its neighbours are mounted around it. */
  const rebase = useCallback(() => {
    const fl = flight.current;
    if (!fl || !fl.n) return;
    const cur = now().x;
    place(cur);
    commit(fl.n, cur);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place, commit]);

  /** A chevron: one more note that way, from wherever the track is going. Within the mounted cards it retargets the
   *  flight with no render; past them, the move under way is committed first. Only the review's ends stop it. */
  const snap = useCallback(
    (dir: 1 | -1) => {
      if (!track.current) return;
      cancelAnimationFrame(starter.current);
      const fl = flight.current;
      let target = (fl ? fl.n : 0) + dir;
      const { at: a, items: list } = live.current;
      if (a + target < 0 || a + target > list.length - 1) return;
      if (reducedMotion()) return commit(target, 0);
      const { x: cur, v } = now();
      if (target < lo() || target > hi()) {
        rebase();
        target = dir;
        return fly(x.current, target, v, 0, motionRoles().note);
      }
      fly(cur, target, v, 0, motionRoles().note);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [commit, fly, rebase],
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
      starter.current = requestAnimationFrame(() => fly(x0, 0, 0, 0, motionRoles().note, () => setFrom(null)));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, items, size, step, place, fly]);

  // A new layout or size: the cards' places change; the track goes to rest.
  useLayoutEffect(() => {
    if (!flight.current) place(0);
  }, [place, size, step]);

  // Reduce motion: the old note fades out over the new one in the middle, --motion-note-fade (150ms).
  useLayoutEffect(() => {
    if (fading === null || !track.current) return;
    const old = track.current.querySelector<HTMLElement>("[data-fading]");
    const cur = track.current.querySelector<HTMLElement>("[data-live]");
    const fade = motionRoles().noteFade;
    cur?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: fade, easing: "ease-out" });
    const a = old?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: fade, easing: "ease-out", fill: "forwards" });
    if (a) a.onfinish = () => setFading(null);
    else setFading(null);
  }, [fading]);

  // The finger drives the track. Added once; everything they read is in `live`.
  useEffect(() => {
    const node = frame.current;
    const t = track.current;
    if (!node || !t) return;
    const debug = swipeDebug();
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
    const ours = (list: TouchList) => [...list].find((t) => t.identifier === id);
    // When each event happened: the event's own timeStamp when it's on the page's clock (it is in current Safari and
    // Chrome), else the time it's handled.
    const when = (e: TouchEvent) => {
      const now = performance.now();
      return Math.abs(e.timeStamp - now) < 1000 ? e.timeStamp : now;
    };
    let lockedAt = 0;
    let cancelled = "";
    let committedAtStart = 0;
    let flightAtStart: number | null = null;
    let startPage = 0;
    const start = (e: TouchEvent) => {
      moved = false;
      if (id !== null || e.touches.length !== 1) return;
      const t = e.touches[0];
      id = t.identifier;
      x0 = t.clientX;
      y0 = t.clientY;
      axis = null;
      dx = 0;
      lockedAt = 0;
      cancelled = "";
      samples = [{ t: when(e), x: t.clientX }];
      cancelAnimationFrame(starter.current);
      layer(true);
      // A grab while it's moving catches it where it is, and the move it was making becomes the selection: this swipe
      // is measured from the card that move was going to, with that card's neighbours mounted around it.
      committedAtStart = live.current.at;
      const caught = flight.current;
      flightAtStart = caught ? live.current.at + caught.n : null;
      base = now().x;
      if (caught) {
        place(base);
        if (caught.n) {
          commit(caught.n, base);
          base = x.current;
        }
      }
      startPage = caught?.n ? 0 : Math.round(-base / live.current.step);
      furthest = 0;
    };
    const move = (e: TouchEvent) => {
      const t = id === null ? null : ours(e.changedTouches);
      if (!t) return;
      dx = t.clientX - x0;
      const dy = t.clientY - y0;
      if (!axis) {
        // Decided once, after AXIS_LOCK px: mostly sideways is the carousel's, mostly up or down the note's scroll.
        if (Math.hypot(dx, dy) < AXIS_LOCK) {
          samples.push({ t: when(e), x: t.clientX });
          return;
        }
        axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
        lockedAt = Math.round(Math.hypot(dx, dy));
        if (axis === "y") {
          debug?.add({ start: x0, axis: `y at ${lockedAt}px`, max: 0, release: 0, v: "", projected: "", decision: "the note's scroll", cancel: "", committed: `#${committedAtStart + 1}`, flight: flightAtStart === null ? "none" : `to #${flightAtStart + 1}, caught` });
          id = null;
          const s = live.current.step;
          if (base) fly(base, Math.max(lo(), Math.min(hi(), Math.round(-base / s))), 0, 0, motionRoles().noteBack);
          else layer(false);
          return;
        }
        moved = true;
      }
      // Sideways from here to the end: the touch is the carousel's, and nothing scrolls under it.
      if (e.cancelable) e.preventDefault();
      const tm = when(e);
      samples.push({ t: tm, x: t.clientX });
      while (samples.length > 2 && tm - samples[0].t > 300) samples.shift();
      furthest = Math.max(furthest, Math.abs(dx));
      if (reducedMotion()) return;
      place(follow(base + dx));
    };
    const cancelSeen = (e: Event) => {
      if (id !== null) cancelled = cancelled ? `${cancelled}, ${e.type}` : e.type;
    };
    // The finger lifts, or the browser takes the touch back (touchcancel): either way the move finishes by where the
    // track is heading, never by springing back for want of a lift.
    const end = (e: TouchEvent) => {
      const t = id === null ? null : ours(e.changedTouches);
      if (!t) return;
      id = null;
      if (e.type === "touchcancel") cancelSeen(e);
      if (axis !== "x") {
        // A tap that caught a move (or a touch that went to the note's scroll) leaves no card halfway: the track
        // settles on the nearest.
        if (!flight.current) {
          const s = live.current.step;
          const p = Math.max(lo(), Math.min(hi(), Math.round(-x.current / s)));
          if (axis === null && Math.abs(x.current + p * s) > 0.5) fly(x.current, p, 0, 0, motionRoles().noteBack);
          else layer(false);
        }
        return;
      }
      const s = live.current.step;
      const m = motionRoles();
      const rel = releaseVelocity(samples, when(e));
      const v = rel.v;
      const from = startPage;
      const snap = decideSnap({ from, dx, v, step: s, furthest, distance: m.snapDistance, velocity: m.snapVelocity, project: m.snapProjection });
      let n = snap.n;
      let why = snap.why;
      const { at: a, items: list } = live.current;
      const clamped = Math.max(-a, Math.min(list.length - 1 - a, n));
      if (clamped !== n) why += a + n < 0 ? "; at the first note" : "; at the last note";
      n = Math.max(lo(), Math.min(hi(), clamped));
      debug?.add({
        start: x0,
        axis: `x at ${lockedAt}px`,
        max: Math.round(furthest),
        release: Math.round(dx),
        v: `${v.toFixed(2)} (${rel.how})`,
        projected: `${Math.round(snap.projected)}px`,
        decision: `${n > from ? "next" : n < from ? "previous" : "stay"} (to #${a + n + 1} of ${list.length}): ${why}`,
        committed: `#${committedAtStart + 1}`,
        flight: flightAtStart === null ? "none" : `to #${flightAtStart + 1}, caught; now the selection (#${a + from + 1})`,
        cancel: cancelled,
      });
      if (reducedMotion()) return commit(n, 0);
      const toward = Math.sign(-n * s - x.current) === Math.sign(v);
      if (n !== from) fly(x.current, n, toward ? v : 0, m.noteBounce, m.note);
      else fly(x.current, n, v, 0, m.noteBack);
    };
    const click = (e: MouseEvent) => {
      if (!moved) return;
      moved = false;
      e.preventDefault();
      e.stopPropagation();
    };
    node.addEventListener("touchstart", start, { passive: true });
    node.addEventListener("touchmove", move, { passive: false });
    node.addEventListener("touchend", end);
    node.addEventListener("touchcancel", end);
    node.addEventListener("click", click, true);
    node.addEventListener("pointercancel", cancelSeen);
    return () => {
      debug?.remove();
      node.removeEventListener("pointercancel", cancelSeen);
      node.removeEventListener("touchstart", start);
      node.removeEventListener("touchmove", move);
      node.removeEventListener("touchend", end);
      node.removeEventListener("touchcancel", end);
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
      <div ref={track} className="absolute inset-0 touch-pan-y">
        {unique.map(({ i, k }) => {
          const isLive = k === 0 && i === at;
          const isFading = i === fading;
          const left = isFading ? slot(at) : slot(from !== null && i === from ? at + k : i);
          return (
            <div
              key={items[i].ruleId}
              data-slot=""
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
