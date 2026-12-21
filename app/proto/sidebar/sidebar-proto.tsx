"use client";
// Prototype only (/proto/sidebar, Dec 21): the reading page's contract sidebar (ContractsNav in shared.tsx), from 1280 up.
// The real review screen (ReviewScreen) on the contract this page holds in state, so switching contracts is under its
// control; nothing in app/review or the page transition changes. Two pickers:
// - Hover, on an unselected contract: CSS keyed to data-sb-hover on <html> (sidebar.css). Today, Fill, Edge, Raised.
// - Switch, between contracts from the sidebar: a capturing click listener catches the sidebar's links and runs the
//   transition around the swap. Today (instant), Fade through the page, Content only, Content rises.
// In every switch the selected card moves to the clicked row at once (its classes swapped in the DOM; the swap then
// draws the same), a click mid-transition goes to the latest contract without queueing (each fade starts from where
// the last left off), Reduce motion is a 150ms fade with no movement, and focus goes where a link's navigation leaves
// it today (the clicked link is gone with the old page, so the document's body). Content only + glide (Dec 21, after
// Adi kept Today's hover and picked Content only): the content does what Content only does, and the selected card glides
// to the new row as the theme switch's chosen pill does (theme-switch.tsx): while it glides, every real row is drawn
// unselected (data-sb-gliding on <html>) and keeps its link, aria-current and focus, and two fixed layers, positioned
// from the rows' measured rects and kept outside React's tree so the content's swap can't take them, draw the card (the
// real card's own classes) and a copy of the rows in the selected text style, clipped to the card. Once the glide has
// landed and the content has swapped, both go and the real card draws, in one task. The panel is this page's own. Keys:
// T shows or hides it. Never merged to main: delete app/proto/sidebar before the next merge of refine.

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { Playbook } from "../../../lib/pipeline/types.ts";
import { motionRoles, reducedMotion } from "../../review/motion.ts";
import ReviewScreen from "../../review/review-screen.tsx";
import { SHORT, type Props, type SampleProps } from "../../review/shared.tsx";
import "./sidebar.css";

type Hover = "today" | "fill" | "edge" | "raised";
type Switch = "today" | "page" | "content" | "rises" | "glide";
type Curve = "theme" | "fade" | "out";
const HOVERS: { id: Hover; label: string; axis: string }[] = [
  { id: "today", label: "Today", axis: "Only the text darkens" },
  { id: "fill", label: "Fill", axis: "A quiet ground, the card's corners, no edge" },
  { id: "edge", label: "Edge", axis: "The card's 1px edge, no ground" },
  { id: "raised", label: "Raised", axis: "The selected card's look, softer" },
];
const SWITCHES: { id: Switch; label: string; axis: string }[] = [
  { id: "today", label: "Today", axis: "Instant, at the top" },
  { id: "page", label: "Fade through the page", axis: "Everything fades, as the way back to the landing page" },
  { id: "content", label: "Content only", axis: "Header and sidebar still; the contract and notes fade" },
  { id: "rises", label: "Content rises", axis: "As Content only, the new page rising 8px" },
  { id: "glide", label: "Content only + glide", axis: "As Content only, the selected card gliding to the new row" },
];
const CURVES: { id: Curve; label: string }[] = [
  { id: "theme", label: "--ease-theme, cubic-bezier(0.645, 0.045, 0.355, 1)" },
  { id: "fade", label: "--ease-fade, cubic-bezier(0.32, 0.72, 0, 1)" },
  { id: "out", label: "cubic-bezier(0.23, 1, 0.32, 1)" },
];
const START = { hover: "today" as Hover, sw: "glide" as Switch, fillLight: 0.952, fillDark: 0.285, raise: 0.5, glideMs: 220, glideCurve: "theme" as Curve };
type Values = typeof START;
/** The contracts the sidebar lists from 1280, in its order (listedBeyondTablet: the four that aren't tablet-only). */
const ORDER = ["northwind", "polytomic", "schematic", "1password"];
const NAV = 'nav[aria-label="Contracts"]';
const RISE = "cubic-bezier(0.23, 1, 0.32, 1)";

const runOf = (a: HTMLAnchorElement) => new URL(a.href).searchParams.get("run");
/** The page's box (layout.tsx), and Margin's contract and notes columns (the grid's second and third cells). */
const pageRoot = () => document.querySelector<HTMLElement>("[data-page-root]");
function columns() {
  const grid = document.querySelector<HTMLElement>(NAV)?.parentElement;
  return grid ? ([grid.children[1], grid.children[2]].filter(Boolean) as HTMLElement[]) : [];
}

/** The selected card to the clicked row at once: the two rows' classes and aria-current swapped in the DOM. The swap
 *  that follows draws the same, so nothing moves when it lands. */
function moveSelected(id: string) {
  const links = [...document.querySelectorAll<HTMLAnchorElement>(`${NAV} a`)];
  const cur = links.find((a) => a.getAttribute("aria-current") === "page");
  const next = links.find((a) => runOf(a) === id);
  if (!next || cur === next) return;
  if (cur) {
    const c = cur.className;
    cur.className = next.className;
    next.className = c;
    cur.removeAttribute("aria-current");
  }
  next.setAttribute("aria-current", "page");
}

// ---------- The glide ----------

type Box = { x: number; y: number; w: number; h: number };
const boxOf = (el: Element): Box => {
  const r = el.getBoundingClientRect();
  return { x: r.x, y: r.y, w: r.width, h: r.height };
};
const px = (v: string) => parseFloat(v) || 0;
/** The selected card's box for a row drawn unselected: its sides grown outward by --side-item-x-selected less
 *  --side-item-x (4px, so its text stays where the row's is), its top and height the row's (--side-selected-gap, 0). */
function cardFor(row: HTMLElement): Box {
  const cs = getComputedStyle(document.documentElement);
  const out = px(cs.getPropertyValue("--side-item-x-selected")) - px(cs.getPropertyValue("--side-item-x"));
  const gap = px(cs.getPropertyValue("--side-selected-gap"));
  const b = boxOf(row);
  return { x: b.x - out, y: b.y - gap, w: b.w + 2 * out, h: b.h + 2 * gap };
}
const placeCard = (b: Box) => ({ left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` });
/** The copy's clip, in its own box (the nav's), rounded as the card. */
const clipTo = (b: Box, nav: Box, r: string) =>
  `inset(${b.y - nav.y}px ${nav.x + nav.w - (b.x + b.w)}px ${nav.y + nav.h - (b.y + b.h)}px ${b.x - nav.x}px round ${r})`;

type Glide = { card: HTMLElement; copy: HTMLElement; nav: Box; radius: string; anims: Animation[]; target: string; landed: boolean } | null;

export function SidebarProto({ all, samples, playbook }: { all: Record<string, SampleProps>; samples: Props["samples"]; playbook: Playbook }) {
  const [id, setId] = useState("northwind");
  const [v, setV] = useState<Values>(START);
  const [panel, setPanel] = useState(true);
  const [ready, setReady] = useState(false);
  const live = useRef(v);
  live.current = v;

  // ?run=, ?v= and ?tune=0 on load (the page is static); every change back into the URL.
  useLayoutEffect(() => {
    const q = new URLSearchParams(location.search);
    const r = q.get("run");
    if (r && all[r]) setId(r);
    try {
      const o = JSON.parse(q.get("v") ?? "null");
      if (o && typeof o === "object") setV((c) => ({ ...c, ...o }));
    } catch {}
    if (q.get("tune") === "0") setPanel(false);
    setReady(true);
  }, [all]);
  useEffect(() => {
    if (!ready) return;
    const url = new URL(location.href);
    url.searchParams.set("run", id);
    if (JSON.stringify(v) === JSON.stringify(START)) url.searchParams.delete("v");
    else url.searchParams.set("v", JSON.stringify(v));
    history.replaceState(history.state, "", url);
  }, [ready, id, v]);

  // The hover, on <html>: the option and its numbers.
  useEffect(() => {
    const h = document.documentElement;
    h.dataset.sbHover = v.hover;
    h.style.setProperty("--sb-fill-light", `oklch(${v.fillLight} 0.001 80)`);
    h.style.setProperty("--sb-fill-dark", `oklch(${v.fillDark} 0 0)`);
    h.style.setProperty("--sb-raise", String(v.raise));
  }, [v]);
  useEffect(
    () => () => {
      const h = document.documentElement;
      delete h.dataset.sbHover;
      for (const k of ["--sb-fill-light", "--sb-fill-dark", "--sb-raise"]) h.style.removeProperty(k);
    },
    [],
  );

  // ---------- The switch ----------
  const ctl = useRef({ want: "northwind", shown: "northwind", hidden: false, running: false, phase: "" as "" | "out" | "in", anims: [] as Animation[] });
  useLayoutEffect(() => {
    ctl.current.want = id;
    ctl.current.shown = id;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  const glide = useRef<Glide>(null);
  /** The layers go and the real card draws, once the card has landed on the contract that's now shown. */
  const handoff = () => {
    const g = glide.current;
    if (!g || !g.landed || ctl.current.shown !== g.target || ctl.current.want !== g.target) return;
    const h = document.documentElement;
    delete h.dataset.sbGliding;
    // For the checks: where the real card draws against where the layer stood, in the same frame.
    const real = document.querySelector(`${NAV} a[aria-current]`);
    if (real) (window as unknown as { __sbHandoff?: unknown }).__sbHandoff = { real: boxOf(real), card: boxOf(g.card) };
    g.card.remove();
    g.copy.remove();
    glide.current = null;
  };
  /** The card from where it is (the real selected card's box, or the layer's mid-glide) to the clicked row's. */
  const startGlide = (to: string) => {
    const nav = document.querySelector<HTMLElement>(NAV);
    if (!nav) return false;
    const h = document.documentElement;
    let g = glide.current;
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
      const plain = nav.querySelector<HTMLElement>("a:not([aria-current])");
      if (!sel || !plain) return false;
      from = boxOf(sel);
      const cs = getComputedStyle(sel);
      const radius = cs.borderTopLeftRadius;
      const navBox = boxOf(nav);
      // The card: the real selected card's own classes, nothing of the row inside it.
      const card = document.createElement("div");
      card.className = "sb-glide-card rounded-contract border border-card-edge bg-surface shadow-card";
      Object.assign(card.style, placeCard(from));
      // The copy: the nav cloned, every row drawn unselected in geometry (so its text sits on the real rows' text to the
      // pixel) and selected in its text (the selected row's weight and ink), clipped to the card.
      const clone = nav.cloneNode(true) as HTMLElement;
      clone.removeAttribute("aria-label");
      for (const a of clone.querySelectorAll<HTMLAnchorElement>("a")) {
        a.className = plain.className;
        a.removeAttribute("aria-current");
        a.removeAttribute("href");
        a.style.color = cs.color;
        a.style.fontWeight = cs.fontWeight;
      }
      Object.assign(clone.style, { position: "absolute", inset: "0", width: `${navBox.w}px`, height: `${navBox.h}px`, margin: "0" });
      const copy = document.createElement("div");
      copy.className = "sb-glide-copy type-ui";
      copy.setAttribute("aria-hidden", "true");
      copy.inert = true;
      Object.assign(copy.style, { left: `${navBox.x}px`, top: `${navBox.y}px`, width: `${navBox.w}px`, height: `${navBox.h}px` });
      copy.append(clone);
      card.setAttribute("aria-hidden", "true");
      document.body.append(card, copy);
      g = glide.current = { card, copy, nav: navBox, radius, anims: [], target: to, landed: false };
      copy.style.clipPath = clipTo(from, navBox, radius);
    }
    // Every real row unselected while the layers draw the card.
    h.dataset.sbGliding = "";
    const row = [...nav.querySelectorAll<HTMLAnchorElement>("a")].find((a) => runOf(a) === to);
    if (!row) return false;
    const dest = cardFor(row);
    g.target = to;
    g.landed = false;
    const { glideMs, glideCurve } = live.current;
    const m = motionRoles();
    const easing = glideCurve === "theme" ? m.easeTheme : glideCurve === "fade" ? m.easeFade : "cubic-bezier(0.23, 1, 0.32, 1)";
    const opts: KeyframeAnimationOptions = { duration: glideMs, easing, fill: "forwards" };
    const cardAnim = g.card.animate([placeCard(from), placeCard(dest)], opts);
    const clipAnim = g.copy.animate([{ clipPath: clipTo(from, g.nav, g.radius) }, { clipPath: clipTo(dest, g.nav, g.radius) }], opts);
    g.anims = [cardAnim, clipAnim];
    const mine = g;
    void Promise.all(g.anims.map((a) => a.finished)).then(
      () => {
        if (glide.current !== mine || mine.target !== to) return;
        Object.assign(mine.card.style, placeCard(dest));
        mine.copy.style.clipPath = clipTo(dest, mine.nav, mine.radius);
        for (const a of mine.anims) a.cancel();
        mine.anims = [];
        mine.landed = true;
        handoff();
      },
      () => undefined,
    );
    return true;
  };

  const swap = (to: string) => {
    flushSync(() => setId(to));
    ctl.current.shown = to;
    handoff();
  };
  /** Each element from where it is now to `to`, abortable (abort() keeps it where it stopped). */
  const animate = async (els: HTMLElement[], to: { opacity: number; transform?: string }, duration: number, easing: string) => {
    const c = ctl.current;
    c.anims = els.map((el) => {
      const cs = getComputedStyle(el);
      const from: Keyframe = { opacity: Number(cs.opacity), transform: cs.transform === "none" ? "translateY(0px)" : cs.transform };
      return el.animate([from, { opacity: to.opacity, transform: to.transform ?? from.transform }], { duration, easing, fill: "forwards" });
    });
    await Promise.all(c.anims.map((a) => a.finished.catch(() => undefined)));
    c.anims = [];
  };
  const settle = (els: HTMLElement[]) => {
    for (const el of els) {
      el.getAnimations().forEach((a) => a.cancel());
      el.style.opacity = "";
      el.style.transform = "";
    }
  };
  const loop = async () => {
    const c = ctl.current;
    if (c.running) return;
    c.running = true;
    try {
      while (!(c.want === c.shown && !c.hidden)) {
        const sw = live.current.sw === "glide" ? "content" : live.current.sw;
        const m = motionRoles();
        const reduce = reducedMotion();
        const targets = () => (sw === "page" ? [pageRoot()].filter(Boolean) as HTMLElement[] : columns());
        if (sw === "today") {
          settle([...columns(), ...[pageRoot()].filter(Boolean) as HTMLElement[]]);
          if (c.want !== c.shown) swap(c.want);
          c.hidden = false;
          continue;
        }
        if (c.want !== c.shown && !c.hidden) {
          // Out: from where it is, never moving.
          c.phase = "out";
          const out = reduce ? m.pageFade : sw === "page" ? m.pageOut : 150;
          const els = targets();
          await animate(els, { opacity: 0 }, out, m.easeFade);
          for (const el of els) {
            el.style.opacity = "0";
            el.getAnimations().forEach((a) => a.cancel());
          }
          c.hidden = true;
          continue;
        }
        // Swap to the latest (the scroll resets with the new page), then in.
        if (c.want !== c.shown) swap(c.want);
        const els = targets();
        const rises = sw === "rises" && !reduce;
        for (const el of els) {
          el.style.opacity = "0";
          if (rises) el.style.transform = "translateY(8px)";
        }
        c.phase = "in";
        const dur = reduce ? m.pageFade : sw === "page" ? m.pageIn : 220;
        await animate(els, { opacity: 1, transform: rises ? "translateY(0px)" : undefined }, dur, rises ? RISE : m.easeFade);
        c.hidden = false;
        // Finished (not stopped by a new click): no inline styles left.
        if (c.want === c.shown) settle(els);
        else for (const el of els) el.getAnimations().forEach((a) => a.cancel());
      }
    } finally {
      c.running = false;
      c.phase = "";
      handoff();
    }
  };
  const go = (to: string) => {
    const c = ctl.current;
    if (!all[to]) return;
    c.want = to;
    // The glide (not under Reduce motion, where the card jumps): it starts with the content's fade-out.
    if (live.current.sw === "glide" && !reducedMotion()) startGlide(to);
    moveSelected(to);
    // A click while the new page fades in: stop it where it is (kept inline) and fade out from there.
    if (c.phase === "in") {
      for (const a of c.anims) {
        try {
          a.commitStyles();
        } catch {}
        a.cancel();
      }
    }
    void loop();
  };
  const goRef = useRef(go);
  goRef.current = go;

  // The sidebar's links, caught before they navigate (a capturing listener), plain clicks only.
  useEffect(() => {
    const on = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest<HTMLAnchorElement>(`${NAV} a`);
      if (!a || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const to = runOf(a);
      if (!to) return;
      e.preventDefault();
      goRef.current(to);
    };
    document.addEventListener("click", on, true);
    return () => document.removeEventListener("click", on, true);
  }, []);

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as Element | null)?.closest("input, textarea, select")) return;
      if (e.key === "t" || e.key === "T") setPanel((p) => !p);
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);

  const nextId = ORDER[(ORDER.indexOf(ctl.current.want) + 1) % ORDER.length] ?? ORDER[0];

  return (
    <>
      <ReviewScreen key={id} sample={all[id]} samples={samples} playbook={playbook} />
      {panel ? (
        <Panel v={v} setV={setV} onClose={() => setPanel(false)} replayTo={SHORT[nextId] ?? nextId} onReplay={() => go(nextId)} />
      ) : (
        <button type="button" className="sb-toggle" onClick={() => setPanel(true)}>
          Tune
        </button>
      )}
    </>
  );
}

function Seg<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="sb-seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={value === o.id} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Slider({ id, label, min, max, step, value, onChange, fmt = (n) => String(n) }: { id: string; label: string; min: number; max: number; step: number; value: number; onChange: (n: number) => void; fmt?: (n: number) => string }) {
  return (
    <div className="sb-row">
      <label htmlFor={id}>
        {label} <output htmlFor={id}>{fmt(value)}</output>
      </label>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

function Panel({ v, setV, onClose, replayTo, onReplay }: { v: Values; setV: (f: (c: Values) => Values) => void; onClose: () => void; replayTo: string; onReplay: () => void }) {
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const drag = useRef<{ id: number; x: number; y: number; ox: number; oy: number } | null>(null);
  const [copied, setCopied] = useState(false);
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setReduce(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  const set = <K extends keyof Values>(k: K, x: Values[K]) => setV((c) => ({ ...c, [k]: x }));
  const edited = JSON.stringify(v) !== JSON.stringify(START);
  const hover = HOVERS.find((h) => h.id === v.hover)!;
  const sw = SWITCHES.find((s) => s.id === v.sw)!;

  async function copy() {
    const lines = [
      "From /proto/sidebar (the contract sidebar from 1280)",
      `  Hover: ${hover.label} (${hover.axis})`,
      ...(v.hover === "fill" ? [`    ground oklch(${v.fillLight} 0.001 80) in light, oklch(${v.fillDark} 0 0) in dark`] : []),
      ...(v.hover === "raised" ? [`    shadow-card at ${Math.round(v.raise * 100)}% of its opacity (light; none in dark)`] : []),
      `  Switch: ${sw.label} (${sw.axis})`,
      ...(v.sw === "glide" ? [`    glide ${v.glideMs}ms on ${CURVES.find((c) => c.id === v.glideCurve)?.label}; the content out 150ms and in 220ms on --ease-fade`] : []),
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {}
  }

  return (
    <section className="sb-panel" aria-label="Sidebar controls" style={{ translate: `${pos.x}px ${pos.y}px` }}>
      <div
        className="sb-head"
        onPointerDown={(e) => {
          if ((e.target as Element).closest("button")) return;
          drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, ox: pos.x, oy: pos.y };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (d && d.id === e.pointerId) setPos({ x: d.ox + e.clientX - d.x, y: d.oy + e.clientY - d.y });
        }}
        onPointerUp={(e) => {
          if (drag.current?.id === e.pointerId) drag.current = null;
        }}
      >
        <span>
          <b>Contract sidebar</b>
          {edited ? " · edited" : ""}
        </span>
        <button type="button" className="sb-close" aria-label="Close the panel" onClick={onClose}>
          ×
        </button>
      </div>

      <fieldset className="sb-group">
        <legend>Hover</legend>
        <Seg label="Hover" value={v.hover} options={HOVERS} onChange={(x) => set("hover", x)} />
        <p className="sb-note">{hover.axis}. Hover a contract that isn't selected.</p>
        {v.hover === "fill" && (
          <>
            <Slider id="sb-fl" label="Ground, light (L)" min={0.9} max={0.99} step={0.002} value={v.fillLight} onChange={(n) => set("fillLight", n)} fmt={(n) => n.toFixed(3)} />
            <Slider id="sb-fd" label="Ground, dark (L)" min={0.2} max={0.36} step={0.005} value={v.fillDark} onChange={(n) => set("fillDark", n)} fmt={(n) => n.toFixed(3)} />
          </>
        )}
        {v.hover === "raised" && (
          <Slider id="sb-rs" label="Shadow strength" min={0} max={1} step={0.05} value={v.raise} onChange={(n) => set("raise", n)} fmt={(n) => `${Math.round(n * 100)}%`} />
        )}
      </fieldset>

      <fieldset className="sb-group">
        <legend>Switch</legend>
        <Seg label="Switch" value={v.sw} options={SWITCHES} onChange={(x) => set("sw", x)} />
        <p className="sb-note">{sw.axis}.{reduce ? " Reduce motion is on: every option is a 150ms fade with no movement." : ""}</p>
        {v.sw === "glide" && (
          <>
            <Slider id="sb-gd" label="Glide duration" min={150} max={400} step={10} value={v.glideMs} onChange={(n) => set("glideMs", n)} fmt={(n) => `${n}ms`} />
            <div className="sb-row">
              <label htmlFor="sb-gc">Glide curve</label>
              <select id="sb-gc" className="sb-select" value={v.glideCurve} onChange={(e) => set("glideCurve", e.target.value as Curve)}>
                {CURVES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </>
        )}
        <button type="button" className="sb-replay" onClick={onReplay}>
          Replay: to {replayTo}
        </button>
      </fieldset>

      <div className="sb-actions">
        <button type="button" onClick={copy}>{copied ? "Copied" : "Copy values"}</button>
        <button type="button" disabled={!edited} onClick={() => setV(() => START)}>
          Start values
        </button>
      </div>
      <p className="sb-note">From 1280 wide. T shows or hides this panel; drag it by its head.</p>
    </section>
  );
}
