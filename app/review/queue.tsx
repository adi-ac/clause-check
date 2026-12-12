"use client";
// Queue, the review screen below 768 wide (review-screen.tsx picks it). Adi's redesign (Dec 11, branch mobile;
// docs/decisions/2026-12-11-mobile.md): three parts filling the visible height, and the page itself never scrolls:
// 1. the header (the lockup and the theme switch, on the page's ground);
// 2. one note, always open, filling the height between them: every rule in turn, in the review's order, starting
//    with the first on load and on a contract change; its heading and decision bar stay put and only what's between
//    them scrolls; a swipe left or right moves to the next or previous note;
// 3. the bottom bar: the full contract (a sheet from the bottom, as before), the contract picker, previous and next.
// From 768 up the screen is Margin instead.

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  AppHeader, PHONE_SHELL, SAFE_BOTTOM,
  type Props, type Review,
} from "./shared.tsx";
import { ContractDocument } from "./contract-document.tsx";
import { FlagBox } from "./flag-box.tsx";
import { ContractPicker } from "./contract-picker.tsx";
import { BAR_PATHS, MS_VIEWBOX } from "./icons.ts";
import { MOTION, reducedMotion, rubberBand, startSlope, useMotion } from "./motion.ts";

const EASE = "cubic-bezier(0.32, 0.72, 0, 1)";
/** Ease-out for what enters or settles. */
const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";

/** A round icon button in the bottom bar: 44px (--bar-h), white, with the theme switch's chosen segment's edge and
 *  shadow (shadow-seg; Adi's pick, Dec 11, /proto/phone): in light a 5% ring and a 4% shadow, in dark the 1px inward
 *  stroke of white at 0.1. Its 1px border is kept, transparent, so its size doesn't change. */
const ICON_BTN =
  "grid size-(--bar-h) shrink-0 cursor-pointer place-items-center rounded-full border border-transparent bg-surface text-ink-2 shadow-seg transition-[background-color] duration-150 ease-out hover:text-ink active:bg-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-default disabled:text-line-2 disabled:active:bg-surface";

/** The contract sheet's close button (Adi's pick, Dec 11, /proto/phone7): the bar button at 40px (--sheet-close),
 *  its icon still 19px, its tap area still 44px (--bar-h) through a transparent ::before 2px around it. Its ground is
 *  sheet-close: white in light, and in dark lighter than the sheet (Adi's pick, Dec 11, /proto/phone11). */
const CLOSE_BTN =
  "relative grid size-(--sheet-close) shrink-0 cursor-pointer place-items-center rounded-full border border-transparent bg-sheet-close text-ink-2 shadow-seg transition-[background-color] duration-150 ease-out before:absolute before:inset-[calc((var(--sheet-close)-var(--bar-h))/2)] before:rounded-full hover:text-ink active:bg-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

/** One half of the chevrons' pill: the bar button without its own ground, round or shadow (the pill has them).
 *  Pressed (Adi's pick, Dec 12, /proto/refine5; was the half filled with sunken as a half-pill, over the pill's
 *  stroke): a sunken circle behind the icon (::before, --chevron-press, the pill's height), fading out over
 *  --chevron-press-fade, none under Reduce motion; the disabled half shows none. The hover color is mouse-only
 *  (Tailwind's hover: is under @media (hover: hover)), so nothing sticks after a tap. */
const CHEVRON_BTN =
  "relative grid size-(--bar-h) shrink-0 cursor-pointer place-items-center border border-transparent bg-transparent text-ink-2 hover:text-ink before:absolute before:top-1/2 before:left-1/2 before:size-(--chevron-press) before:-translate-x-1/2 before:-translate-y-1/2 before:rounded-full before:bg-sunken before:opacity-0 before:transition-opacity before:duration-(--chevron-press-fade) before:ease-out active:before:opacity-100 disabled:active:before:opacity-0 motion-reduce:before:transition-none [&>svg]:relative focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-default disabled:text-line-2";

function BarIcon({ d, className = "" }: { d: string; className?: string }) {
  // Material Symbols Rounded, outlined, at weight 400 (Dec 11; 600 drew it heavier than the switch), 19px (--bar-icon), in the button's ink.
  return (
    <svg aria-hidden viewBox={MS_VIEWBOX} fill="currentColor" className={`size-(--bar-icon) ${className}`}>
      <path d={d} />
    </svg>
  );
}

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Swipe the note left for the next one, right for the previous. Touch and pen only (a mouse drags to select text and
 *  has the chevrons): horizontal only, decided after 10px of travel; the note follows the finger, and goes when it
 *  has travelled a quarter of its width or is flicked (0.4px/ms over the last 100ms); otherwise it springs back. At
 *  either end it gives (a quarter of the travel) and springs back. Vertical travel is the note's own scroll: the
 *  note is touch-action: pan-y, so the browser keeps vertical panning and leaves horizontal to this. A swipe that
 *  moved swallows the click it ends with. Under reduced motion the note doesn't move; a swipe past the threshold
 *  just swaps it. */
/** Where an element sits along x right now, animated or not. */
function currentX(el: HTMLElement) {
  const t = getComputedStyle(el).transform;
  return t && t !== "none" ? new DOMMatrixReadOnly(t).m41 : 0;
}

/*  Refined (MOTION.note.refined, /proto/motion): a swipe grabs a note that's still moving in (its animation stops
 *  where it is); at either end the note rubber-bands (iOS's curve, not a quarter of the travel); on release it goes
 *  when it has travelled MOTION.note.distance of its width or was flicked faster than MOTION.note.velocity (px/ms over
 *  the last 100ms), unless the finger sat still for 90ms before letting go (then distance alone) or came back 10px from
 *  the furthest it reached (then it goes back); going hands the release speed to the one note transition (Queue's go),
 *  going back takes MOTION.note.back ms on the note curve. */
function useSwipe(el: React.RefObject<HTMLElement | null>, key: string, can: (dir: 1 | -1) => boolean, commit: (dir: 1 | -1) => void, handoff?: React.RefObject<{ v: number } | null>) {
  useEffect(() => {
    const node = el.current;
    if (!node) return;
    let id: number | null = null;
    let x0 = 0;
    let y0 = 0;
    let dx = 0;
    let axis: "x" | "y" | null = null;
    let moved = false;
    let samples: { t: number; x: number }[] = [];
    let base = 0;
    let furthest = 0;
    const refined = () => MOTION.note.refined;

    const settle = () => {
      const from = node.style.transform;
      node.style.transform = "";
      if (!from || reduced()) return;
      if (refined()) node.animate([{ transform: from }, { transform: "translate3d(0,0,0)" }], { duration: MOTION.note.back, easing: MOTION.note.curve });
      else node.animate([{ transform: from }, { transform: "translate3d(0,0,0)" }], { duration: 320, easing: EASE_OUT });
    };
    const down = (e: PointerEvent) => {
      if (e.pointerType === "mouse" || id !== null) return;
      id = e.pointerId;
      x0 = e.clientX;
      y0 = e.clientY;
      dx = 0;
      axis = null;
      moved = false;
      samples = [{ t: e.timeStamp, x: e.clientX }];
      base = 0;
      furthest = 0;
      // Refined: a note still coming in is caught where it is.
      if (refined() && node.getAnimations().length) {
        base = currentX(node);
        node.getAnimations().forEach((a) => a.cancel());
        node.style.transform = base ? `translate3d(${base}px,0,0)` : "";
      }
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      const ddx = e.clientX - x0;
      const ddy = e.clientY - y0;
      if (!axis) {
        if (Math.hypot(ddx, ddy) < 10) return;
        axis = Math.abs(ddx) > Math.abs(ddy) ? "x" : "y";
        if (axis === "y") {
          id = null;
          return;
        }
        moved = true;
        try {
          node.setPointerCapture(e.pointerId);
        } catch {
          // A pointer the browser no longer knows: the moves still reach the note while the finger stays on it.
        }
      }
      dx = ddx;
      samples.push({ t: e.timeStamp, x: e.clientX });
      while (samples.length > 2 && e.timeStamp - samples[0].t > 100) samples.shift();
      if (refined()) dx = base + ddx;
      furthest = Math.max(furthest, Math.abs(dx));
      if (reduced()) return;
      const dir: 1 | -1 = dx < 0 ? 1 : -1;
      if (refined()) node.style.transform = `translate3d(${can(dir) ? dx : rubberBand(dx, node.offsetWidth)}px,0,0)`;
      else node.style.transform = `translate3d(${can(dir) ? dx : dx / 4}px,0,0)`;
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = null;
      if (axis !== "x") return;
      if (refined()) {
        const dir: 1 | -1 = dx < 0 ? 1 : -1;
        // Speed over the last 100ms before the release; none if the finger sat still for 90ms (it placed, not threw).
        const last = samples[samples.length - 1];
        const recent = samples.filter((s) => e.timeStamp - s.t <= 100);
        const v = e.timeStamp - last.t > 90 || recent.length < 2 ? 0 : (recent[recent.length - 1].x - recent[0].x) / Math.max(1, recent[recent.length - 1].t - recent[0].t);
        const far = Math.abs(dx) > node.offsetWidth * MOTION.note.distance;
        const flick = Math.abs(v) > MOTION.note.velocity && Math.sign(v) === Math.sign(dx);
        const backedOff = furthest - Math.abs(dx) > 10;
        if (!can(dir) || backedOff || !(far || flick)) return settle();
        if (handoff) handoff.current = { v: Math.sign(v) === Math.sign(dx) ? Math.abs(v) : 0 };
        return commit(dir);
      }
      const a = samples[0];
      const b = samples[samples.length - 1];
      const v = (b.x - a.x) / Math.max(1, b.t - a.t);
      const dir: 1 | -1 = dx < 0 ? 1 : -1;
      const far = Math.abs(dx) > node.offsetWidth / 4;
      const flick = Math.abs(v) > 0.4 && Math.sign(v) === Math.sign(dx) && Math.abs(dx) > 24;
      if (!can(dir) || !(far || flick)) return settle();
      if (reduced()) {
        node.style.transform = "";
        return commit(dir);
      }
      // Out the way it was going, at least as fast as the finger, then the next note comes in (Queue's enter).
      const from = node.style.transform;
      const out = node.animate(
        [{ transform: from, opacity: 1 }, { transform: `translate3d(${-dir * node.offsetWidth}px,0,0)`, opacity: 0 }],
        { duration: 180, easing: "cubic-bezier(0.33, 1, 0.68, 1)", fill: "forwards" },
      );
      out.onfinish = () => commit(dir);
    };
    const cancel = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = null;
      if (axis === "x") settle();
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
  }, [el, key, can, commit]);
}

/** On a review held by the caller (review-screen.tsx), so it carries over to Margin and back. */
export function Queue({ sample, samples, playbook, review }: Props & { review: Review }) {
  const { items, index, select } = review;
  const motion = useMotion();
  // Always a note open (Dec 11): the first on load and on a contract change (the page reloads with the new contract).
  // Until the effect below has run, show the first.
  const at = index >= 0 ? index : 0;
  const r = items[at];
  useEffect(() => {
    if (index < 0) select(0);
  }, [index, select]);

  const [drawer, setDrawerState] = useState(false);
  const drawerBody = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  // The sheet shows the contract as it is (no underlines) and doesn't scroll to the note's clause (Dec 11). It opens at
  // the top the first time; after that where the reader left it, for this contract, for the session (sessionStorage,
  // so a contract switch, which reloads the page, keeps each contract's place).
  const scrollKey = `clausecheck-sheet-scroll:${sample.id}`;
  useEffect(() => {
    const el = drawerBody.current;
    if (!el) return;
    try {
      el.scrollTop = Number(sessionStorage.getItem(scrollKey)) || 0;
    } catch {
      // Storage blocked: it opens at the top.
    }
    let frame = 0;
    const keep = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        try {
          sessionStorage.setItem(scrollKey, String(Math.round(el.scrollTop)));
        } catch {
          // Storage blocked: the place holds while the page is open (the sheet stays mounted).
        }
      });
    };
    el.addEventListener("scroll", keep, { passive: true });
    return () => {
      el.removeEventListener("scroll", keep);
      cancelAnimationFrame(frame);
    };
  }, [scrollKey]);

  // Focus goes into the drawer when it opens and back to what opened it when it closes.
  const setDrawer = (open: boolean | ((v: boolean) => boolean)) => {
    setDrawerState((v) => {
      const next = typeof open === "function" ? open(v) : open;
      if (next && !v) opener.current = document.activeElement as HTMLElement | null;
      if (!next && v) requestAnimationFrame(() => opener.current?.focus?.());
      return next;
    });
  };
  useEffect(() => {
    if (drawer) closeBtn.current?.focus({ preventScroll: true });
  }, [drawer]);

  // A tap outside the open sheet closes it, as the scrim's did. On window, so a control that stops a click's
  // propagation keeps the sheet open; added after the click that opened the sheet has finished (React runs this
  // effect during that click, which would otherwise reach the listener and close the sheet at once).
  useEffect(() => {
    if (!drawer) return;
    function onClick(e: MouseEvent) {
      if (!sheet.current?.contains(e.target as Node)) setDrawer(false);
    }
    const id = setTimeout(() => window.addEventListener("click", onClick));
    return () => {
      clearTimeout(id);
      window.removeEventListener("click", onClick);
    };
  }, [drawer]);

  // Escape closes the sheet, as any dialog does. There are no other keyboard shortcuts (Adi, Dec 8).
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setDrawer(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // Previous and next stop at the ends (no wrap): the first note has no previous, the last no next.
  const can = useCallback((dir: 1 | -1) => at + dir >= 0 && at + dir < items.length, [at, items.length]);
  // Refined: the note's place when it leaves (a swipe's finger, or mid-transition) and the release speed, for the move.
  const handoff = useRef<{ v: number } | null>(null);
  const pending = useRef<{ fromX: number; v: number } | null>(null);
  const go = useCallback((dir: 1 | -1) => {
    if (!can(dir)) return;
    if (MOTION.note.refined) {
      pending.current = { fromX: note.current ? currentX(note.current) : 0, v: handoff.current?.v ?? 0 };
      handoff.current = null;
    }
    select(at + dir);
  }, [at, can, select]);

  // A new note comes in from the side it's on (the next from the right, the previous from the left), whatever moved
  // to it: a swipe, a chevron, or a decision moving on to the next undecided flag. None under reduced motion.
  const note = useRef<HTMLElement>(null);
  const shown = useRef(at);
  // Refined: the note that's leaving, drawn again beside the new one while they move (its box, place, speed, scroll).
  const [ghost, setGhost] = useState<{ at: number; dir: 1 | -1; fromX: number; v: number; scroll: number; box: { left: number; top: number; width: number; height: number } } | null>(null);
  const ghostEl = useRef<HTMLElement>(null);
  const lastScroll = useRef(0);
  useEffect(() => {
    const el = note.current;
    if (!el) return;
    const keep = (e: Event) => {
      if ((e.target as HTMLElement).classList?.contains("overflow-y-auto")) lastScroll.current = (e.target as HTMLElement).scrollTop;
    };
    el.addEventListener("scroll", keep, { capture: true, passive: true });
    return () => el.removeEventListener("scroll", keep, { capture: true });
  }, [r?.ruleId]);
  useLayoutEffect(() => {
    const was = shown.current;
    shown.current = at;
    const el = note.current;
    if (was === at || !el) return;
    if (MOTION.note.refined) {
      const p = pending.current;
      pending.current = null;
      setGhost({ at: was, dir: at > was ? 1 : -1, fromX: p?.fromX ?? 0, v: p?.v ?? 0, scroll: lastScroll.current, box: { left: el.offsetLeft, top: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight } });
      lastScroll.current = 0;
      return;
    }
    if (reduced()) return;
    const dir = at > was ? 1 : -1;
    el.animate(
      [{ transform: `translate3d(${dir * Math.min(96, el.offsetWidth * 0.3)}px,0,0)`, opacity: 0 }, { transform: "translate3d(0,0,0)", opacity: 1 }],
      { duration: 240, easing: EASE_OUT },
    );
  }, [at]);
  // Refined: the one transition between notes, whatever moved to the next (a chevron, a swipe, a decision): the two
  // notes move as one strip, the old one out and the new one in, by the note's width plus the side padding, on
  // MOTION.note's duration and curve. A swipe starts it from where the finger let go; if the finger was faster than
  // the curve starts, the duration shortens so the notes leave at the finger's speed (never slower than it). Under
  // reduced motion nothing moves: the notes cross-fade over 150ms.
  useLayoutEffect(() => {
    if (!ghost) return;
    const g = ghostEl.current;
    const el = note.current;
    if (!g || !el) return;
    const sc = g.querySelector<HTMLElement>(".overflow-y-auto");
    if (sc) sc.scrollTop = ghost.scroll;
    const done = () => setGhost((cur) => (cur === ghost ? null : cur));
    if (reducedMotion()) {
      el.style.opacity = "0";
      const frame = requestAnimationFrame(() => {
        el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: "ease-out" });
        el.style.opacity = "";
        g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, easing: "ease-out", fill: "forwards" }).onfinish = done;
      });
      return () => cancelAnimationFrame(frame);
    }
    const { dir, fromX, v } = ghost;
    const m = MOTION.note;
    const D = el.offsetLeft + el.offsetWidth;
    const R = D + dir * fromX;
    const s0 = startSlope(m.curve);
    const T = m.velocityAware && v > (s0 * R) / m.duration ? Math.max(120, (s0 * R) / v) : m.duration;
    // Both start where they are on the next frame, not in this task: rendering two notes can take a while, and an
    // animation created now would count that time and show up already partway (a jump from where the finger let go).
    const from = `translate3d(${fromX}px,0,0)`;
    const into = `translate3d(${fromX + dir * D}px,0,0)`;
    g.style.transform = from;
    el.style.transform = into;
    const frame = requestAnimationFrame(() => {
      g.animate([{ transform: from }, { transform: `translate3d(${-dir * D}px,0,0)` }], { duration: T, easing: m.curve, fill: "forwards" }).onfinish = done;
      el.animate([{ transform: into }, { transform: "translate3d(0,0,0)" }], { duration: T, easing: m.curve });
      el.style.transform = "";
    });
    return () => cancelAnimationFrame(frame);
  }, [ghost]);
  useSwipe(note, r?.ruleId ?? "", can, go, handoff);

  if (!r) return <div className={PHONE_SHELL}><AppHeader sample={sample} samples={samples} layout="queue" /></div>;

  return (
    <div className={PHONE_SHELL}>
      {/* While the sheet is open everything behind it is inert: a tap there lands on the shell and closes the sheet. */}
      <div className="contents" inert={drawer || undefined}>
      <AppHeader sample={sample} samples={samples} layout="queue" />
      <main className="relative flex min-h-0 flex-1 flex-col pt-(--note-gap-top) pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))]">
        {/* The note fills the height whatever it holds; it's keyed by rule, so a new note starts at its top. */}
        <article
          key={r.ruleId}
          ref={note}
          aria-labelledby={`note-${r.ruleId}`}
          className="flex min-h-0 flex-1 touch-pan-y flex-col overflow-hidden rounded-card border border-card-edge bg-surface shadow-note [--color-line:var(--color-note-rule)]"
        >
          <FlagBox r={r} review={review} playbook={playbook} sample={sample} mode="card" />
        </article>
        {/* Refined: the note leaving, beside the new one, until they've moved. */}
        {ghost && items[ghost.at] && (
          <article
            key={`leaving-${items[ghost.at].ruleId}`}
            ref={ghostEl}
            aria-hidden
            inert
            style={ghost.box}
            className="pointer-events-none absolute flex flex-col overflow-hidden rounded-card border border-card-edge bg-surface shadow-note [--color-line:var(--color-note-rule)]"
          >
            <FlagBox r={items[ghost.at]} review={review} playbook={playbook} sample={sample} mode="card" />
          </article>
        )}
        {/* Says which note is showing after a move: its title and where it is in the review. */}
        <p aria-live="polite" className="sr-only">{`${r.ruleTitle}, ${at + 1} of ${items.length}`}</p>
      </main>

      {/* The bottom bar: no ground, edge or shadow, on the page; every control 44px and fully round. */}
      {/* Above the note in the stacking order (its own stacking context, z-10), so the note's shadow passes under the
          buttons, not over them; the open drawer (z-30 and z-40, outside it) still covers it. */}
      <nav aria-label="Contract and rules" className={`relative z-10 grid flex-none grid-cols-[1fr_auto_1fr] items-center gap-2 pt-(--note-gap-bottom) pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] ${SAFE_BOTTOM}`}>
        <button type="button" aria-label="Full contract" onClick={() => setDrawer(true)} className={`${ICON_BTN} justify-self-start`}>
          <BarIcon d={BAR_PATHS.contract} />
        </button>
        <ContractPicker sample={sample} samples={samples} place="bar" />
        {/* Previous and next share one pill (Adi's pick, Dec 11, /proto/phone5): the pill has the bar buttons' ground,
            round and shadow, and each half is its own 44px button. No divider. A pressed half shows a circle as tall as the
            pill (CHEVRON_BTN), which would cover shadow-seg's inward stroke (seg-stroke: white 10% in dark, none in light)
            if the pill drew it on its own ground; so the pill takes shadow-seg-outer (the ring and shadows) and ::after
            draws the stroke above the buttons (no taps). At rest it looks as before (Dec 12). */}
        <div className="relative flex justify-self-end rounded-full bg-surface shadow-seg-outer after:pointer-events-none after:absolute after:inset-0 after:z-2 after:rounded-full after:shadow-[inset_0_0_0_1px_var(--color-seg-stroke)]">
          <button type="button" aria-label="Previous rule" disabled={!can(-1)} onClick={() => go(-1)} className={`${CHEVRON_BTN} rounded-l-full`}>
            <BarIcon d={BAR_PATHS.prev} />
          </button>
          <button type="button" aria-label="Next rule" disabled={!can(1)} onClick={() => go(1)} className={`${CHEVRON_BTN} rounded-r-full`}>
            <BarIcon d={BAR_PATHS.next} />
          </button>
        </div>
      </nav>
      </div>

      {/* Full contract: a sheet from the bottom. The page behind it is dimmed by the sheet's own shadow, spread over
          the whole screen (scrim, fading in and out), not by a fixed scrim element: Safari 26 tints the status bar from
          a fixed element's background at the top of the screen, and kept the scrim's gray there after the sheet closed
          (Dec 11). With no such element the status bar stays the page's color, open or closed. A tap outside the sheet
          closes it (the page behind is inert meanwhile, so the tap lands on the shell). Its top corners are the note's
          (rounded-card, 24px; Adi, Dec 11). It doesn't clip what's inside (no overflow: hidden): in desktop browsers a
          backdrop blur under an ancestor's rounded overflow clip lost its mask and showed a hard edge (Dec 12), so the
          glass header and the bottom fade are layers over the scroller with their own corners, and nothing needs clipping.
          Its top is the note's (Adi, Dec 12; was the safe area plus 40px): the safe area, the header (--header-pad-top and
          --header-h, as AppHeader) and the gap to the note (--note-gap-top, as <main>), from the same roles; its bottom
          is the screen's, so it holds at any height, with Safari's toolbar shown or hidden. */}
      <aside
        ref={sheet}
        aria-label="Full contract"
        role="dialog"
        aria-modal={drawer || undefined}
        inert={!drawer}
        className={
          motion.sheet.refined
            ? // Refined (/proto/motion): the sheet slides on MOTION.sheet's curve (enter, then a faster exit) and the scrim
              // is its own layer below (opacity, composited), on the same duration and curve, so the two arrive and leave
              // together. Under reduced motion neither moves: both fade over 200ms.
              `fixed z-40 flex flex-col bg-excerpt [--color-hairline:var(--color-sheet-hairline)] [--title-size:var(--sheet-title-size)] [--doc-parties-gap:var(--sheet-parties-gap)] inset-x-0 bottom-0 top-[calc(env(safe-area-inset-top,0px)+var(--header-pad-top)+var(--header-h)+var(--note-gap-top))] rounded-t-card shadow-[var(--shadow-sheet)] transition-[translate,opacity] duration-(--sheet-t) ease-(--sheet-curve) motion-reduce:duration-200 motion-reduce:ease-out ${
                drawer ? "" : "pointer-events-none translate-y-[calc(100%+64px)] motion-reduce:translate-y-0 motion-reduce:opacity-0"
              }`
            : `fixed z-40 flex flex-col bg-excerpt [--color-hairline:var(--color-sheet-hairline)] [--title-size:var(--sheet-title-size)] [--doc-parties-gap:var(--sheet-parties-gap)] transition-[translate,box-shadow] motion-reduce:transition-none inset-x-0 bottom-0 top-[calc(env(safe-area-inset-top,0px)+var(--header-pad-top)+var(--header-h)+var(--note-gap-top))] rounded-t-card ${
                drawer ? "shadow-[var(--shadow-sheet),0_0_0_100vmax_var(--color-scrim)]" : "translate-y-[calc(100%+64px)] shadow-[var(--shadow-sheet),0_0_0_100vmax_transparent]"
              }`
        }
        style={
          motion.sheet.refined
            ? ({ "--sheet-t": `${drawer ? motion.sheet.enter : motion.sheet.exit}ms`, "--sheet-curve": motion.sheet.curve } as React.CSSProperties)
            : {
                transitionDuration: drawer ? "280ms, 240ms" : "180ms, 160ms",
                transitionTimingFunction: `${EASE}, linear`,
              }
        }
      >
        {motion.sheet.refined && (
          <div
            aria-hidden
            className={`pointer-events-none absolute inset-0 rounded-t-card shadow-[0_0_0_100vmax_var(--color-scrim)] transition-opacity duration-(--sheet-t) ease-(--sheet-curve) motion-reduce:duration-200 motion-reduce:ease-out ${drawer ? "opacity-100" : "opacity-0"}`}
          />
        )}
        {/* The scroller starts under the handle's strip (0.75rem), as before, where the sheet's corner curve is 3px in and
            the contract's text 16px in, so nothing it shows reaches outside the corners and it needs no clip of its own;
            its first 3.5rem (the header's bar) is padding, so the contract starts where it did when the header was
            sticky inside it. It ends with the
            bottom fade's room (--sheet-fade plus the safe area; was max(20px, the safe area)), so the contract's last
            line scrolls clear of it, and shows no scrollbar (Adi, Dec 12); scrolling, momentum and the remembered place
            are unchanged. */}
        <div ref={drawerBody} className="mt-3 min-h-0 flex-1 overflow-y-auto overscroll-contain pt-14 pb-[calc(var(--sheet-fade)+env(safe-area-inset-bottom,0px))] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {/* The contract exactly as Margin draws it (contract-document.tsx): title, parties line, then the clauses with
              their § numbers and headings, section headings for runs, hairlines and spacing roles; no open rule, so no
              underlines. The sheet's own: the side padding (16px; Margin's column sits in its grid), and its ground, the
              note's contract box's (excerpt), with its hairline (sheet-hairline; Adi's pick, Dec 11, /proto/phone8), and the
              title's size (--sheet-title-size, 30px; /proto/phone9) and its gap to the parties line (--sheet-parties-gap,
              12px; /proto/phone10). */}
          <div className="px-4 pb-5">
            <ContractDocument sample={sample} />
          </div>
        </div>
        {/* The sheet's header (Dec 11): the handle, then only a close button like the bottom bar's, on a glass bar like the
            header's on tablet and desktop (.app-bar, on the contract's ground), so the words scrolling under it fade
            away. A layer over the scroller (Dec 12; was sticky inside it) with the sheet's own top corners; its glass is
            solid over the handle's strip (--app-bar-solid) and fades below the bar as before. It takes no taps or
            swipes but the close button's, so a swipe that starts on it scrolls the contract. */}
        <div className="app-bar pointer-events-none absolute inset-x-0 top-0 z-10 rounded-t-card [--app-bar-solid:0.75rem] [--color-page:var(--color-excerpt)]">
          <div aria-hidden className="mx-auto mt-2 h-1 w-9 rounded-full bg-line-2" />
          <div className="flex h-14 items-center justify-end px-3">
            <button ref={closeBtn} type="button" aria-label="Close the contract" onClick={() => setDrawer(false)} className={`${CLOSE_BTN} pointer-events-auto`}>
              <BarIcon d={BAR_PATHS.close} />
            </button>
          </div>
        </div>
        {/* The bottom edge's fade, the glass header mirrored (.sheet-fade; Adi's pick, Dec 12, /proto/refine3). */}
        <div aria-hidden className="sheet-fade" />
      </aside>
    </div>
  );
}
