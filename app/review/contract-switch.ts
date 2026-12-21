"use client";
// Switching contracts from Margin's sidebar (ContractsNav, from 1280; Adi's pick, Dec 21, from /proto/sidebar: Content
// only + glide; docs/decisions/2026-12-21-contract-switch.md). A plain click on a row (or Enter on it):
// - The selected card moves to the row at once (`usePendingContract`, so ContractsNav draws it there and aria-current
//   moves with it), and glides there: while it does, every real row is drawn unselected (data-contract-gliding on
//   <html>; globals.css) and keeps its link, aria-current and focus, and two aria-hidden layers draw the selected look:
//   the card, with the real card's own classes, and a copy of the rows in the selected text style clipped to it, as the
//   theme switch's chosen pill and its ink clip do (theme-switch.tsx). The theme switch places its pill from sums of
//   roles because its segments are fixed; the sidebar's rows aren't, so the layers are placed from the rows' measured
//   boxes. They're fixed layers on <body>, outside React's tree, so the review's remount on the new contract can't take
//   them mid-glide. The card goes over --motion-glide (220ms) on --ease-theme.
// - At the same time the contract and notes columns ([data-switch-fade] in Margin) fade out over --motion-switch-out
//   (150ms) on --ease-fade; once they're gone the next contract is navigated to (the router, no reload), and while
//   data-contract-switch is on <html> the new columns mount hidden (globals.css), at the top (a new review), then fade in
//   over --motion-switch-in (220ms) on --ease-fade. The header and the sidebar never move.
// - Once the card has landed and the new contract is on the page, the layers go and the real card draws, in one task,
//   where the layer stood.
// - A click while one runs goes to the newest row from where things are: the card from where it is, the columns from
//   their current opacity; nothing queues.
// - Reduce motion: the card jumps, and the columns fade over --motion-switch-fade (150ms) each way.
// - Focus goes where a navigation leaves it, as before (the row that had it goes with the old page).
// Only these clicks animate: a direct link, a reload, the landing card's transition and the browser's back are as they
// were.

import { motionRoles, reducedMotion } from "./motion.ts";

// ---------- The pending row (the selected card moves at once) ----------

let pending: string | null = null;
const listeners = new Set<() => void>();
function setPending(id: string | null) {
  if (pending === id) return;
  pending = id;
  listeners.forEach((l) => l());
}
export const pendingStore = {
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  get: () => pending,
  server: () => null,
};

// ---------- Where things are ----------

const NAV = "[data-contracts-nav]";
const ready = (id: string) => !!document.querySelector(`[data-review-run="${CSS.escape(id)}"]`);
const columns = () => [...document.querySelectorAll<HTMLElement>("[data-switch-fade]")];
const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

type Box = { x: number; y: number; w: number; h: number };
const boxOf = (el: Element): Box => {
  const r = el.getBoundingClientRect();
  return { x: r.x, y: r.y, w: r.width, h: r.height };
};
const px = (v: string) => parseFloat(v) || 0;
/** The selected card's box for a row drawn unselected: its sides out by --side-item-x-selected less --side-item-x (4px,
 *  so its text stays where the row's is), its top and height the row's, out by --side-selected-gap (0). */
function cardFor(row: HTMLElement): Box {
  const cs = getComputedStyle(document.documentElement);
  const out = px(cs.getPropertyValue("--side-item-x-selected")) - px(cs.getPropertyValue("--side-item-x"));
  const gap = px(cs.getPropertyValue("--side-selected-gap"));
  const b = boxOf(row);
  return { x: b.x - out, y: b.y - gap, w: b.w + 2 * out, h: b.h + 2 * gap };
}
const place = (b: Box) => ({ left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` });
const clip = (b: Box, nav: Box, r: string) =>
  `inset(${b.y - nav.y}px ${nav.x + nav.w - (b.x + b.w)}px ${nav.y + nav.h - (b.y + b.h)}px ${b.x - nav.x}px round ${r})`;
const rowFor = (nav: Element, id: string) =>
  [...nav.querySelectorAll<HTMLAnchorElement>("a[data-contract]")].find((a) => a.dataset.contract === id) ?? null;

// ---------- The switch ----------

type Glide = { card: HTMLElement; copy: HTMLElement; nav: Box; radius: string; anims: Animation[]; target: string; landed: boolean };
const S = {
  want: "",
  shown: "",
  /** The columns are faded out (and data-contract-switch is on <html>). */
  hidden: false,
  running: false,
  phase: "" as "" | "out" | "in",
  anims: [] as Animation[],
  glide: null as Glide | null,
};

/** The layers go and the real card draws where they stood: once the card has landed on the contract that's now shown. */
function handoff() {
  const g = S.glide;
  if (!g || !g.landed || S.shown !== g.target || S.want !== g.target) return;
  delete document.documentElement.dataset.contractGliding;
  g.card.remove();
  g.copy.remove();
  S.glide = null;
}

/** The layers go without landing (no row to land on, or the contract never came), and the rows draw as React has them. */
function dropGlide() {
  const g = S.glide;
  delete document.documentElement.dataset.contractGliding;
  if (!g) return;
  for (const a of g.anims) a.cancel();
  g.card.remove();
  g.copy.remove();
  S.glide = null;
}

/** The card from where it is (the real selected card, or the layer mid-glide) to the row's place. False when there's no
 *  card to glide (a check's own page has no selected contract): the card then just appears on the new row. */
function glideTo(to: string) {
  const nav = document.querySelector<HTMLElement>(NAV);
  if (!nav) return false;
  const root = document.documentElement;
  let g = S.glide;
  let from: Box;
  if (g) {
    from = boxOf(g.card);
    for (const a of g.anims) {
      try {
        a.commitStyles();
      } catch {}
      a.cancel();
    }
  } else {
    const sel = nav.querySelector<HTMLElement>("a[aria-current]");
    const plain = nav.querySelector<HTMLElement>("a[data-contract]:not([aria-current])");
    if (!sel || !plain) return false;
    from = boxOf(sel);
    const cs = getComputedStyle(sel);
    const radius = cs.borderTopLeftRadius;
    const navBox = boxOf(nav);
    // The card: the real selected card's own classes.
    const card = document.createElement("div");
    card.className = "contract-glide rounded-contract border border-card-edge bg-surface shadow-card";
    card.setAttribute("aria-hidden", "true");
    Object.assign(card.style, place(from));
    // The copy: the sidebar cloned, every row in the unselected geometry (so its text sits on the real rows' text to the
    // pixel) and in the selected text style (the selected row's weight and ink), clipped to the card.
    const clone = nav.cloneNode(true) as HTMLElement;
    clone.removeAttribute("aria-label");
    clone.removeAttribute("data-contracts-nav");
    for (const a of clone.querySelectorAll<HTMLAnchorElement>("a")) {
      a.className = plain.className;
      a.removeAttribute("aria-current");
      a.removeAttribute("href");
      a.removeAttribute("data-contract");
      a.style.color = cs.color;
      a.style.fontWeight = cs.fontWeight;
    }
    Object.assign(clone.style, { position: "absolute", inset: "0", width: `${navBox.w}px`, height: `${navBox.h}px`, margin: "0" });
    const copy = document.createElement("div");
    copy.className = "contract-glide contract-glide-copy type-ui";
    copy.setAttribute("aria-hidden", "true");
    copy.inert = true;
    Object.assign(copy.style, { left: `${navBox.x}px`, top: `${navBox.y}px`, width: `${navBox.w}px`, height: `${navBox.h}px`, clipPath: clip(from, navBox, radius) });
    copy.append(clone);
    document.body.append(card, copy);
    g = S.glide = { card, copy, nav: navBox, radius, anims: [], target: to, landed: false };
  }
  // Every real row unselected while the layers draw the card.
  root.dataset.contractGliding = "";
  const row = rowFor(nav, to);
  if (!row) {
    dropGlide();
    return false;
  }
  const dest = cardFor(row);
  g.target = to;
  g.landed = false;
  const m = motionRoles();
  const opts: KeyframeAnimationOptions = { duration: m.glide, easing: m.easeTheme, fill: "forwards" };
  g.anims = [g.card.animate([place(from), place(dest)], opts), g.copy.animate([{ clipPath: clip(from, g.nav, g.radius) }, { clipPath: clip(dest, g.nav, g.radius) }], opts)];
  const mine = g;
  void Promise.all(g.anims.map((a) => a.finished)).then(
    () => {
      if (S.glide !== mine || mine.target !== to) return;
      Object.assign(mine.card.style, place(dest));
      mine.copy.style.clipPath = clip(dest, mine.nav, mine.radius);
      for (const a of mine.anims) a.cancel();
      mine.anims = [];
      mine.landed = true;
      handoff();
    },
    () => undefined,
  );
  return true;
}

/** Each element from where it is now to `opacity`, stoppable (a new click keeps it where it stopped). */
async function fadeTo(els: HTMLElement[], opacity: number, duration: number, easing: string) {
  S.anims = els.map((el) => el.animate([{ opacity: Number(getComputedStyle(el).opacity) }, { opacity }], { duration, easing, fill: "forwards" }));
  await Promise.all(S.anims.map((a) => a.finished.catch(() => undefined)));
  S.anims = [];
}

async function run(navigate: (id: string) => void) {
  if (S.running) return;
  S.running = true;
  const root = document.documentElement;
  try {
    while (!(S.want === S.shown && !S.hidden)) {
      const m = motionRoles();
      const reduce = reducedMotion();
      if (S.want !== S.shown && !S.hidden) {
        S.phase = "out";
        const els = columns();
        await fadeTo(els, 0, reduce ? m.switchFade : m.switchOut, m.easeFade);
        // Hidden: the CSS holds the columns at 0, so the new ones mount unseen.
        root.dataset.contractSwitch = "";
        for (const el of els) {
          el.getAnimations().forEach((a) => a.cancel());
          el.style.opacity = "";
        }
        S.hidden = true;
        continue;
      }
      if (S.want !== S.shown) {
        // The newest contract, once it's on the page (or a newer click asks for another).
        const to = S.want;
        navigate(to);
        const t0 = performance.now();
        while (!ready(to) && S.want === to && performance.now() - t0 < 10000) await frame();
        if (!ready(to)) {
          if (S.want !== to) continue;
          // It never came: show what's there.
          S.want = S.shown;
          dropGlide();
          break;
        }
        S.shown = to;
        handoff();
        if (S.want !== to) continue;
      }
      S.phase = "in";
      const els = columns();
      for (const el of els) el.style.opacity = "0";
      root.removeAttribute("data-contract-switch");
      await fadeTo(els, 1, reduce ? m.switchFade : m.switchIn, m.easeFade);
      S.hidden = false;
      for (const el of els) {
        el.getAnimations().forEach((a) => a.cancel());
        if (S.want === S.shown) el.style.opacity = "";
      }
    }
  } finally {
    S.running = false;
    S.phase = "";
    if (S.want === S.shown) {
      root.removeAttribute("data-contract-switch");
      for (const el of columns()) el.style.opacity = "";
      S.hidden = false;
      setPending(null);
    }
    handoff();
  }
}

/** A plain click on a sidebar row: `to` the clicked contract, `current` the one on the page, `navigate` the router. */
export function switchContract(to: string, current: string, navigate: (id: string) => void) {
  if (!S.running) {
    S.shown = current;
    S.hidden = false;
  }
  if (to === S.want && S.running) return;
  if (!S.running && to === current) return;
  S.want = to;
  // The card glides with the columns' fade-out (not under Reduce motion: there it jumps with the pending row).
  if (!reducedMotion()) glideTo(to);
  setPending(to);
  // A click while the new contract fades in: stop it where it is (kept inline) and fade out from there.
  if (S.phase === "in") {
    for (const a of S.anims) {
      try {
        a.commitStyles();
      } catch {}
      a.cancel();
    }
  }
  void run(navigate);
}
