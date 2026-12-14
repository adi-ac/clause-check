"use client";
// Margin's notes opening and closing, 768 and up (Adi's pick, Dec 14, from /proto/motion2: C "Unfold"; the Motion
// roles --motion-unfold, --motion-fold, --ease-unfold and the cross-fade's fractions; docs/decisions/2026-12-12-motion.md).
//
// Margin swaps a note's pill and box in one commit and places every note in the same commit (margin.tsx's layout
// effect sets each [data-note]'s transform). A MutationObserver on the notes' column sees that commit before the frame
// is painted (its callback is a microtask), with each note's old transform, the box or pill React added and the one it
// removed (unmounted, but whole), and runs the toggle as one timeline, started on the click:
//   - The card: a frame drawn with the box's own classes (ground, 1px edge, corners, shadow), absolute in the note,
//     grows from where the pill was drawn, at its height and with its round ends, to the box, so its edge and shadow
//     are there from the first frame; the box draws no ground, edge or shadow meanwhile and its content is clipped to
//     the frame. Closing, a copy of the box (React has unmounted it) shrinks the same way back to the pill.
//   - The pill's label and the box's title are both centred on the cited line, so the note starts where the two
//     coincide and travels with them: they cross-fade on one line (the label out by --unfold-label-out, the title in
//     from --unfold-title-from to --unfold-title-to; closing, the title from --fold-title-from to --fold-title-to and
//     the card from --fold-card-from over the pill), so Acumin 14px never jumps to Drummond 600.
//   - The boxes paint above the notes (z-index 2 while it runs); every other note that moves runs on the same curve
//     from where it was drawn, starting no higher than 6px under the card above (Margin's stacking), so no note is
//     ever seen over a box.
//   - Interruptible: clicked mid-unfold, the closing card starts from the height and place it had reached.
//   - One movement per click (Dec 14, after Adi's recording showed the browser's smooth scroll, longer and on its own
//     curve, carrying the column on after the unfold had ended): the scroll to the opened rule's clause is driven
//     here, on the timeline's clock, curve and duration, so it starts and ends with the unfold; and only when the
//     cited line is out of view (above the glass header's fade, or within --unfold-room of the bottom). A wheel, touch
//     or key from the reader takes the scroll back at once.
//   - The page never clamps: while a toggle runs the page's scrollable height is held at least where it was (the
//     closing box's copy and the sliding notes add to it and take it away again); at the end it goes back to Margin's
//     own height, but never below what keeps the reader's scroll position where it is.
// Every animation fills both ways while it runs, and at the end every one is let go and every inline style taken off,
// leaving exactly the state Margin drew. Reduce motion: the box fades in over --motion-unfold-fade-in, a closed box's
// copy out over --motion-unfold-fade-out, and the notes jump.

import { easing, motionRoles, reducedMotion } from "./motion.ts";

const ty = (n: HTMLElement, style = n.style.transform) => Number(/translateY\((-?[\d.]+)px\)/.exec(style ?? "")?.[1] ?? 0);
const drawnOffset = (n: HTMLElement) => parseFloat(getComputedStyle(n).translate.split(" ")[1] ?? "0") || 0;
const padTop = (n: HTMLElement) => parseFloat(getComputedStyle(n).paddingTop) || 0;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

type Timing = { duration: number; easing: string };
/** The toggle's timeline: every animation it runs, started together on the click's frame, the slides (to retarget
 *  one that Margin places again), the cards (to read where an interrupted one had got to), and what to undo. */
type Timeline = {
  t: Timing;
  t0: number | null;
  anims: Animation[];
  slides: Map<HTMLElement, { a: Animation; d: number }>;
  frames: Map<HTMLElement, HTMLElement>;
  cleanup: (() => void)[];
};

/** `pane` scrolls (Margin's main); `target()` is where it scrolls to show the open rule (clauseScrollTarget in
 *  shared.tsx), or null. */
export function installNoteMotion(column: HTMLElement, place: () => void, pane: HTMLElement, target: () => number | null) {
  let timeline: Timeline | null = null;
  // Margin's grid, whose min-height Margin grows as notes need it; the space after it in the pane.
  const grid = column.parentElement as HTMLElement;
  const gridTop = () => grid.getBoundingClientRect().top - pane.getBoundingClientRect().top + pane.scrollTop;
  const after = Math.max(0, pane.scrollHeight - (gridTop() + grid.offsetHeight));
  const minH = () => parseFloat(grid.style.minHeight) || 0;

  /** Holds the page's scrollable height at least where it is now, while a toggle runs. `base` is Margin's own
   *  min-height from before the first hold of a run of toggles. */
  let base: number | null = null;
  const hold = () => {
    if (base === null) base = minH();
    grid.style.minHeight = `${Math.max(minH(), pane.scrollHeight - gridTop() - after)}px`;
  };
  /** Lets it go, around `finish` (which removes the copies and the inline styles): first the height that keeps the
   *  reader's scroll position, so nothing the toggle takes away can clamp it; then back to Margin's own (grown as it
   *  needs), but never below that. */
  const release = (finish: () => void) => {
    const keep = pane.scrollTop + pane.clientHeight - gridTop() - after;
    grid.style.minHeight = `${Math.max(minH(), keep)}px`;
    finish();
    grid.style.minHeight = `${Math.max(base ?? 0, keep)}px`;
    base = null;
    place();
  };

  /** Page end B and C (/proto/page-end; Margin's grid has data-page-end): the page never ends above the window's
   *  bottom edge. Margin's grid takes the larger of its own height (data-natural-min: under the contract or the
   *  lowest note) and what the reader's scroll position needs (data-held-min), kept here on every scroll. So a note
   *  closing near the bottom shortens nothing on screen, and the room it leaves goes only as the reader scrolls up,
   *  below the window, where its going can't be seen. */
  const trackView = () => {
    if (!grid.dataset.pageEnd || grid.dataset.pageEnd === "A") {
      delete grid.dataset.heldMin;
      return;
    }
    const need = pane.scrollTop + pane.clientHeight - gridTop() - after;
    grid.dataset.heldMin = String(need);
    const want = Math.max(Number(grid.dataset.naturalMin) || 0, need);
    if (!timeline && minH() > want + 0.5) grid.style.minHeight = `${want}px`;
  };
  pane.addEventListener("scroll", trackView, { passive: true });
  window.addEventListener("resize", trackView);
  trackView();

  /** The scroll to the opened rule's clause, on the timeline's own clock: each frame it reads how far the timeline
   *  is (so a slowed one slows it too) and puts the pane there on the same curve. Stopped by a new toggle or by the
   *  reader. */
  let scrolling: (() => void) | null = null;
  const stopScroll = () => scrolling?.();
  const userScroll = (e: Event) => {
    if (e.type !== "keydown" || ["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes((e as KeyboardEvent).key)) stopScroll();
  };
  for (const type of ["wheel", "touchstart", "keydown"]) pane.addEventListener(type, userScroll, { passive: true });
  /** Where the opened box's title (on its cited line) is in the pane, and whether that counts as in view: below the
   *  glass header's fade and at least --unfold-room above the bottom. */
  const inView = (box: HTMLElement) => {
    const m = motionRoles();
    const line = (box.querySelector("[data-note-line]") ?? box).getBoundingClientRect();
    const pr = pane.getBoundingClientRect();
    const bar = pane.querySelector<HTMLElement>(".app-bar")?.getBoundingClientRect();
    const top = (bar ? bar.bottom - pr.top : 0) + m.navFade;
    const y = line.top - pr.top;
    return y >= top && line.bottom - pr.top <= pane.clientHeight - m.unfoldRoom;
  };
  const scrollFor = (tl: Timeline | null, box: HTMLElement) => {
    stopScroll();
    const to = target();
    if (to === null || inView(box)) return;
    const from = pane.scrollTop;
    if (Math.abs(to - from) < 0.5) return;
    if (!tl) {
      pane.scrollTop = to;
      return;
    }
    const ease = easing(tl.t.easing);
    // The clock: an animation of nothing, on the timeline (its start, duration and speed).
    const clock = add(tl, column, [], { duration: tl.t.duration });
    let id = 0;
    const step = () => {
      // Cancelled (a new toggle took over): leave the pane where it is.
      if (clock.playState === "idle") {
        scrolling = null;
        return;
      }
      const k = Math.min(1, Math.max(0, Number(clock.currentTime ?? 0) / tl.t.duration));
      pane.scrollTop = lerp(from, to, ease(k));
      if (k < 1) id = requestAnimationFrame(step);
      else scrolling = null;
    };
    scrolling = () => {
      cancelAnimationFrame(id);
      scrolling = null;
    };
    step();
  };

  const endTimeline = () => {
    if (!timeline) return;
    const tl = timeline;
    timeline = null;
    tl.anims.forEach((a) => a.cancel());
    tl.cleanup.forEach((f) => f());
  };

  /** Adds an animation to the timeline, from the click's frame. */
  const add = (tl: Timeline, el: Element, kf: Keyframe[], opts: KeyframeAnimationOptions) => {
    const a = el.animate(kf, { ...opts, fill: "both" });
    if (tl.t0 !== null) a.startTime = tl.t0;
    tl.anims.push(a);
    return a;
  };
  const frames = (t: Timing, make: (k: number) => Keyframe) => ({ kf: [make(0), make(1)], opts: { duration: t.duration, easing: t.easing } });

  const radiiOf = (el: HTMLElement) => {
    const cs = getComputedStyle(el);
    return [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].map((x) => parseFloat(x) || 0);
  };
  const radii = (r: number[]) => r.map((x) => `${x.toFixed(2)}px`).join(" ");
  const clipTo = (top: number, bottom: number, r: number[]) => `inset(${Math.max(0, top).toFixed(2)}px 0 ${Math.max(0, bottom).toFixed(2)}px 0 round ${radii(r)})`;

  /** A removed pill or box, copied back into its note where it was, taking no taps and read by nothing. */
  const ghost = (note: HTMLElement, node: HTMLElement) => {
    const g = node.cloneNode(true) as HTMLElement;
    g.querySelectorAll("[id]").forEach((x) => x.removeAttribute("id"));
    g.querySelectorAll("[data-note-line]").forEach((x) => x.removeAttribute("data-note-line"));
    // A copy is mounted anew, so its chevron would replay its turn on mount (from the other way): it holds.
    g.querySelectorAll<SVGElement>(".chevron").forEach((c) => (c.style.animation = "none"));
    Object.assign(g.style, { position: "absolute", left: "0", right: "0", top: `${padTop(note)}px`, zIndex: "5", pointerEvents: "none" });
    g.setAttribute("aria-hidden", "true");
    g.setAttribute("inert", "");
    g.dataset.unfoldCopy = "";
    note.appendChild(g);
    return g;
  };

  /** The card's frame: the box's own classes, absolute in the note, behind the content. */
  const cardFrame = (tl: Timeline, note: HTMLElement, like: HTMLElement) => {
    const f = document.createElement("div");
    f.className = like.className;
    f.setAttribute("aria-hidden", "true");
    f.dataset.unfoldCopy = "";
    Object.assign(f.style, { position: "absolute", left: "0", right: "0", padding: "0", zIndex: "0", pointerEvents: "none" });
    note.prepend(f);
    tl.frames.set(note, f);
    return f;
  };
  const bare = (el: HTMLElement) => {
    Object.assign(el.style, { background: "transparent", borderColor: "transparent", boxShadow: "none", zIndex: "1" });
    if (getComputedStyle(el).position === "static") el.style.position = "relative";
  };

  /** The card's path: its top in the note, its height and corners from `a` to `b`, and the content (its top in the
   *  note `cTop`, its height `H`) clipped to it. */
  const cardPath = (tl: Timeline, frame: HTMLElement, content: HTMLElement, H: number, cTop: number, a: { top: number; h: number; r: number[] }, b: { top: number; h: number; r: number[] }) => {
    const at = (e: number) => ({ top: lerp(a.top, b.top, e), h: lerp(a.h, b.h, e), r: a.r.map((x, i) => lerp(x, b.r[i], e)) });
    const clip = (e: number) => {
      const s = at(e);
      return clipTo(s.top - cTop, H - (s.top - cTop) - s.h, s.r);
    };
    const s0 = at(0);
    Object.assign(frame.style, { top: `${s0.top}px`, height: `${s0.h}px`, borderRadius: radii(s0.r) });
    content.style.clipPath = clip(0);
    const kf = frames(tl.t, (e) => {
      const s = at(e);
      return { top: `${s.top}px`, height: `${s.h}px`, borderRadius: radii(s.r) };
    });
    add(tl, frame, kf.kf, kf.opts);
    const kc = frames(tl.t, (e) => ({ clipPath: clip(e) }));
    add(tl, content, kc.kf, kc.opts);
  };

  type Card = { top0: number; h0: number; content: number };

  /** Opening: the card grows from the pill to the box; the pill's content (a copy, without its ground or edge) and the
   *  box's header cross-fade on one line. */
  const unfold = (tl: Timeline, note: HTMLElement, box: HTMLElement, pill: HTMLElement | null, H: number, p: number, r: number[], c: Card) => {
    const m = motionRoles();
    const frame = cardFrame(tl, note, box);
    const prev = box.getAttribute("style");
    bare(box);
    tl.cleanup.push(() => {
      if (prev === null) box.removeAttribute("style");
      else box.setAttribute("style", prev);
      frame.remove();
    });
    const from = { top: c.top0, h: c.h0, r: c.h0 <= p + 0.5 ? r.map(() => p / 2) : r };
    cardPath(tl, frame, box, H, c.content, from, { top: c.content, h: H, r });
    const dur = tl.t.duration;
    const head = box.querySelector<HTMLElement>("button[aria-expanded]");
    if (head) {
      head.style.opacity = "0";
      tl.cleanup.push(() => (head.style.opacity = ""));
      add(tl, head, [{ opacity: 0 }, { opacity: 0, offset: m.unfoldTitleFrom }, { opacity: 1, offset: m.unfoldTitleTo }, { opacity: 1 }], { duration: dur, easing: "linear" });
    }
    if (pill) {
      const g = ghost(note, pill);
      Object.assign(g.style, { top: `${c.top0}px`, background: "transparent", borderColor: "transparent", boxShadow: "none" });
      tl.cleanup.push(() => g.remove());
      add(tl, g, [{ opacity: 1 }, { opacity: 0, offset: m.unfoldLabelOut }, { opacity: 0 }], { duration: dur, easing: "linear" });
    }
  };

  /** Closing: the box's copy, bare, where it was drawn, over a card that shrinks from where it was to the pill; the
   *  copy's title fades out, then the card, over the real pill under it, the same shape by then. */
  const fold = (tl: Timeline, note: HTMLElement, g: HTMLElement, p: number, r: number[], c: Card) => {
    const m = motionRoles();
    const H = g.offsetHeight;
    const frame = cardFrame(tl, note, g);
    bare(g);
    g.style.position = "absolute";
    g.style.top = `${c.content}px`;
    tl.cleanup.push(() => {
      frame.remove();
      g.remove();
    });
    cardPath(tl, frame, g, H, c.content, { top: c.top0, h: c.h0, r }, { top: padTop(note), h: p, r: r.map(() => p / 2) });
    const dur = tl.t.duration;
    add(tl, g, [{ opacity: 1 }, { opacity: 1, offset: m.foldTitleFrom }, { opacity: 0, offset: m.foldTitleTo }, { opacity: 0 }], { duration: dur, easing: "linear" });
    add(tl, frame, [{ opacity: 1 }, { opacity: 1, offset: m.foldCardFrom }, { opacity: 0 }], { duration: dur, easing: "linear" });
  };

  type Toggle = { olds: Map<HTMLElement, string | null>; opened: { box: HTMLElement; pill: HTMLElement | null } | null; closed: { note: HTMLElement; box: HTMLElement }[] };

  const toggled = (tg: Toggle) => {
    const m = motionRoles();
    const notes = [...column.querySelectorAll<HTMLElement>(":scope > [data-note]")];
    // Where each note is drawn now (its old place plus anything still running), before anything is stopped.
    const drawn = new Map(notes.map((n) => [n, (tg.olds.has(n) ? ty(n, tg.olds.get(n) ?? "") : ty(n)) + drawnOffset(n)]));
    // A card still moving: its height and its top in its note, so a closing one starts from where it had got to.
    const reached = new Map<HTMLElement, { h: number; off: number }>();
    for (const [n, f] of timeline?.frames ?? []) {
      const fr = f.getBoundingClientRect();
      reached.set(n, { h: fr.height, off: fr.top - n.getBoundingClientRect().top });
    }
    stopScroll();
    endTimeline();
    column.querySelectorAll(":scope > [data-note] > [data-unfold-copy]").forEach((g) => g.remove());
    const openedNote = tg.opened ? (tg.opened.box.parentElement as HTMLElement) : null;
    const pillEl = column.querySelector<HTMLElement>(":scope > [data-note] > button");
    const p = pillEl?.offsetHeight || 34.3;

    hold();
    if (reducedMotion()) {
      // The box fades; the notes jump; the scroll, when there is one, jumps.
      if (tg.opened) {
        tg.opened.box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: m.unfoldFadeIn, easing: "ease" });
        scrollFor(null, tg.opened.box);
      }
      const fades = tg.closed.map(({ note, box }) => {
        const g = ghost(note, box);
        return { g, a: g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: m.unfoldFadeOut, easing: "ease-out", fill: "forwards" }) };
      });
      Promise.all(fades.map((f) => f.a.finished.catch(() => undefined))).then(() => {
        if (timeline) return;
        release(() => fades.forEach((f) => f.g.remove()));
      });
      return;
    }

    const tl: Timeline = { t: { duration: tg.opened ? m.unfold : m.fold, easing: m.easeUnfold }, t0: document.timeline.currentTime as number | null, anims: [], slides: new Map(), frames: new Map(), cleanup: [] };
    timeline = tl;
    const copies = new Map(tg.closed.map(({ note, box }) => [note, ghost(note, box)]));
    // The boxes paint above every moving note, and a card is opaque, so no note is ever seen inside one.
    const raised = [openedNote, ...copies.keys()].filter(Boolean) as HTMLElement[];
    raised.forEach((n) => (n.style.zIndex = "2"));

    // The first line's middle from the top of `of`: the pill's label in a pill, the title in a box.
    const firstMid = (el: Element | null, of: Element) => {
      const t = el && document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode();
      if (!t) return null;
      const range = document.createRange();
      range.setStart(t, 0);
      range.setEnd(t, 1);
      const r = range.getBoundingClientRect();
      return r.top + r.height / 2 - of.getBoundingClientRect().top;
    };
    const labelOff = (pillEl && firstMid(pillEl.querySelector("[data-note-line]"), pillEl)) ?? p / 2;
    const titleOff = (box: HTMLElement) => firstMid(box.querySelector("h2 span"), box) ?? labelOff;

    // Starts, in final order. The opened and closed notes start where the pill's label and the box's title coincide
    // (the pill's place opening, the box's closing), the card where the pill or box was drawn; every other note from
    // where it was drawn; none higher than 6px under the card above at the start.
    const cards = new Map<HTMLElement, Card>();
    const order = [...notes].sort((a, b) => ty(a) - ty(b));
    let edge = -Infinity;
    for (const n of order) {
      const final = ty(n);
      const g = copies.get(n);
      const pd = padTop(n);
      const was = drawn.get(n) ?? final;
      let start: number;
      if (n === openedNote || g) {
        const r0 = reached.get(n);
        const align = titleOff(n === openedNote ? tg.opened!.box : (g as HTMLElement)) - labelOff;
        const s0 = n === openedNote ? was - align : was + align;
        const top0 = was + (r0 ? r0.off : pd) - s0;
        const h0 = r0 ? r0.h : n === openedNote ? p : (g as HTMLElement).offsetHeight;
        const push = Math.max(0, edge + 6 + pd - (was + (r0 ? r0.off : pd)));
        start = s0 + push;
        cards.set(n, { top0, h0, content: n === openedNote ? pd : was + pd - s0 });
        edge = start + top0 + h0;
      } else {
        start = Math.max(was, edge + 6);
        edge = start + n.offsetHeight;
      }
      const d = start - final;
      if (Math.abs(d) < 0.5) continue;
      n.style.translate = `0 ${d}px`;
      tl.cleanup.push(() => (n.style.translate = ""));
      const k = frames(tl.t, (e) => ({ translate: `0 ${lerp(d, 0, e)}px` }));
      tl.slides.set(n, { a: add(tl, n, k.kf, k.opts), d });
    }

    if (tg.opened && openedNote) {
      const box = tg.opened.box;
      unfold(tl, openedNote, box, reached.has(openedNote) ? null : tg.opened.pill, box.offsetHeight, p, radiiOf(box), cards.get(openedNote)!);
    }
    for (const [note, g] of copies) fold(tl, note, g, p, radiiOf(g), cards.get(note)!);
    if (tg.opened) scrollFor(tl, tg.opened.box);

    // At the end: let every animation go, take every inline style off, and let Margin place the notes once more at
    // rest (WebKit measures a title line a fraction of a pixel off while its note is mid-slide).
    Promise.all(tl.anims.map((a) => a.finished.catch(() => undefined))).then(() => {
      raised.forEach((n) => (n.style.zIndex = ""));
      if (timeline !== tl) return;
      timeline = null;
      release(() => {
        tl.anims.forEach((a) => a.cancel());
        tl.cleanup.forEach((f) => f());
      });
    });
  };

  /** A note Margin places again while the timeline runs (its ResizeObserver): its slide is retargeted, keeping the
   *  timeline's progress, not restarted. */
  const replaced = (n: HTMLElement, oldStyle: string | null) => {
    const tl = timeline;
    if (!tl) return;
    const delta = ty(n) - ty(n, oldStyle ?? "");
    if (Math.abs(delta) < 0.25) return;
    const s = tl.slides.get(n);
    if (s) {
      s.d -= delta;
      (s.a.effect as KeyframeEffect).setKeyframes(frames(tl.t, (e) => ({ translate: `0 ${lerp(s.d, 0, e)}px` })).kf);
      return;
    }
    const d = -delta;
    const k = frames(tl.t, (e) => ({ translate: `0 ${lerp(d, 0, e)}px` }));
    tl.slides.set(n, { a: add(tl, n, k.kf, k.opts), d });
  };

  const observer = new MutationObserver((records) => {
    const olds = new Map<HTMLElement, string | null>();
    const opened: HTMLElement[] = [];
    const closed: { note: HTMLElement; box: HTMLElement }[] = [];
    const pills = new Map<HTMLElement, HTMLElement>();
    for (const r of records) {
      const t = r.target as HTMLElement;
      if (t.dataset?.note === undefined) continue;
      if (r.type === "attributes") {
        // The first record of a note in this batch has its old place.
        if (!olds.has(t)) olds.set(t, r.oldValue);
        continue;
      }
      r.addedNodes.forEach((n) => {
        if (n instanceof HTMLElement && n.dataset.unfoldCopy === undefined && n.tagName === "DIV") opened.push(n);
      });
      r.removedNodes.forEach((n) => {
        if (!(n instanceof HTMLElement) || n.dataset.unfoldCopy !== undefined) return;
        if (n.tagName === "DIV") closed.push({ note: t, box: n });
        else if (n.tagName === "BUTTON") pills.set(t, n);
      });
    }
    if (opened.length || closed.length) {
      const o = opened[0] ? { box: opened[0], pill: pills.get(opened[0].parentElement as HTMLElement) ?? null } : null;
      toggled({ olds, opened: o, closed });
    } else if (timeline) for (const [n, old] of olds) replaced(n, old);
  });
  observer.observe(column, { subtree: true, childList: true, attributes: true, attributeFilter: ["style"], attributeOldValue: true });

  return () => {
    stopScroll();
    for (const type of ["wheel", "touchstart", "keydown"]) pane.removeEventListener(type, userScroll);
    pane.removeEventListener("scroll", trackView);
    window.removeEventListener("resize", trackView);
    observer.disconnect();
    endTimeline();
    column.querySelectorAll("[data-unfold-copy]").forEach((g) => g.remove());
  };
}
