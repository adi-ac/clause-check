"use client";
// Prototype only (/proto/note-hover, Dec 23): the real review (ReviewScreen), 744 wide and up, with a panel that sets the
// lightness of a closed note's stroke on hover, one slider per theme. Today a closed note is card-edge at rest and line-2
// on hover (margin.tsx); line-2 is also the contract picker's and the Counsel Brief pill's hover, so the role isn't
// touched: note-hover.css overrides the closed notes' hover alone, from two custom properties on <html>. "Hold hover"
// draws the stroke without a mouse, for a touch screen. No production file changes. Never merged to main: delete
// app/proto/note-hover before the next merge of refine.

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { toSrgb, wcag, type Lch } from "../../../lib/color/oklch.ts";
import type { Playbook } from "../../../lib/pipeline/types.ts";
import ReviewScreen from "../../review/review-screen.tsx";
import { SHORT, type Props, type SampleProps } from "../../review/shared.tsx";
import "./note-hover.css";

type Rgb = [number, number, number];
export type Ground = { today: Lch; note: Rgb; rest: Rgb };
type Shade = "light" | "dark";
type Theme = Shade | "system";
type Hold = "off" | "one" | "all";

const RANGE: Record<Shade, { min: number; max: number }> = { light: { min: 0.5, max: 0.95 }, dark: { min: 0.25, max: 0.7 } };
const STEP = 0.005;
const round = (n: number) => Math.round(n * 1000) / 1000;
const clamp = (n: number, { min, max }: { min: number; max: number }) => Math.min(max, Math.max(min, n));

function useMedia(query: string) {
  return useSyncExternalStore(
    (l) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", l);
      return () => mq.removeEventListener("change", l);
    },
    () => window.matchMedia(query).matches,
    () => null,
  );
}

const CLOSED = ":scope > button:not([data-unfold-copy])";

/** The note "One note" holds: a closed one in view, the same one until it opens or leaves the view, then the first. */
function useHeldNote(on: boolean) {
  const [held, setHeld] = useState<string | null>(null);
  useEffect(() => {
    if (!on) return;
    let frame = 0;
    const read = () => {
      frame = 0;
      const seen = [...document.querySelectorAll<HTMLElement>("[data-note]")]
        .filter((n) => {
          const pill = n.querySelector(CLOSED);
          if (!pill) return false;
          const r = pill.getBoundingClientRect();
          return r.top > 72 && r.bottom < innerHeight - 8;
        })
        .map((n) => n.dataset.note!);
      setHeld((h) => (h && seen.includes(h) ? h : (seen[0] ?? null)));
    };
    const soon = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };
    read();
    const mo = new MutationObserver(soon);
    mo.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("scroll", soon, true);
    window.addEventListener("resize", soon);
    return () => {
      cancelAnimationFrame(frame);
      mo.disconnect();
      window.removeEventListener("scroll", soon, true);
      window.removeEventListener("resize", soon);
    };
  }, [on]);
  return on ? held : null;
}

export function NoteHover({
  all, samples, playbook, grounds,
}: {
  all: Record<string, SampleProps>;
  samples: Props["samples"];
  playbook: Playbook;
  grounds: Record<Shade, Ground>;
}) {
  const [id, setId] = useState("northwind");
  const [l, setL] = useState<Record<Shade, number>>({ light: grounds.light.today.l, dark: grounds.dark.today.l });
  const [theme, setTheme] = useState<Theme>("system");
  const [picked, setPicked] = useState<Hold | null>(null);
  const [ready, setReady] = useState(false);
  const wide = useMedia("(min-width: 744px)");
  const coarse = useMedia("(pointer: coarse)");
  const systemDark = useMedia("(prefers-color-scheme: dark)");
  const hold: Hold = picked ?? (coarse ? "one" : "off");
  const shown: Shade = theme === "system" ? (systemDark ? "dark" : "light") : theme;
  const held = useHeldNote(!!wide && hold === "one");

  // ?run=, ?light=, ?dark=, ?hold= and ?theme= on load (the page is static), else the theme the reader has kept; every
  // change goes back into the URL, so a reload, or the header picker's own (it loads the page on the new ?run=), keeps
  // it. Written once a drag rests: Safari refuses more than 100 changes in 30 seconds.
  useLayoutEffect(() => {
    const q = new URLSearchParams(location.search);
    const run = q.get("run");
    if (run && all[run]) setId(run);
    const read = (s: Shade, today: number) => {
      const n = parseFloat(q.get(s) ?? "");
      return Number.isFinite(n) ? round(clamp(n, RANGE[s])) : today;
    };
    setL((v) => ({ light: read("light", v.light), dark: read("dark", v.dark) }));
    const h = q.get("hold");
    if (h === "off" || h === "one" || h === "all") setPicked(h);
    const t = q.get("theme") ?? document.documentElement.dataset.theme;
    if (t === "light" || t === "dark") setTheme(t);
    setReady(true);
  }, [all]);
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => {
      const url = new URL(location.href);
      url.searchParams.set("run", id);
      url.searchParams.set("light", l.light.toFixed(3));
      url.searchParams.set("dark", l.dark.toFixed(3));
      url.searchParams.set("theme", theme);
      if (picked) url.searchParams.set("hold", picked);
      history.replaceState(history.state, "", url);
    }, 250);
    return () => clearTimeout(t);
  }, [ready, id, l, theme, picked]);

  // The two strokes, on <html>, before paint (note-hover.css picks the theme's).
  useLayoutEffect(() => {
    const h = document.documentElement;
    for (const s of ["light", "dark"] as const) h.style.setProperty(`--nh-${s}`, `oklch(${l[s]} ${grounds[s].today.c} ${grounds[s].today.h})`);
    return () => {
      h.style.removeProperty("--nh-light");
      h.style.removeProperty("--nh-dark");
    };
  }, [l, grounds]);

  // The theme on <html>, never kept, after the review mounts (its own switch applies the kept choice on mount). A click
  // on the review's switch moves this one with it.
  useEffect(() => {
    if (!ready) return;
    const h = document.documentElement;
    if (theme === "system") delete h.dataset.theme;
    else h.dataset.theme = theme;
    for (const m of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]'))
      m.content = (theme === "system" ? m.media.includes("dark") : theme === "dark") ? "#000000" : "#ffffff";
    const mo = new MutationObserver(() => {
      const t = h.dataset.theme;
      setTheme(t === "light" || t === "dark" ? t : "system");
    });
    mo.observe(h, { attributes: true, attributeFilter: ["data-theme"] });
    return () => mo.disconnect();
  }, [ready, theme, id, wide]);

  // From 1280 the sidebar's rows go to /review: here they open the contract on this page.
  useEffect(() => {
    const on = (e: MouseEvent) => {
      const to = (e.target as Element | null)?.closest?.<HTMLElement>("[data-contracts-nav] a[data-contract]")?.dataset.contract;
      if (!to || !all[to] || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      e.stopPropagation();
      setId(to);
    };
    window.addEventListener("click", on, true);
    return () => window.removeEventListener("click", on, true);
  }, [all]);

  if (wide === null) return null;
  if (!wide) return <p className="nh-outside">Phones have no hover. Open this page 744px wide or more.</p>;
  const which = hold === "all" ? "[data-note]" : held ? `[data-note="${held}"]` : null;
  return (
    <>
      {which && <style>{`${which} > button:not([data-unfold-copy]) { border-color: var(--nh-stroke); }`}</style>}
      <ReviewScreen key={id} sample={all[id]} samples={samples} playbook={playbook} />
      <Panel
        {...{ id, setId, samples, grounds, l, theme, setTheme, shown, hold }}
        setHold={setPicked}
        move={(s, n) => {
          setL((v) => ({ ...v, [s]: n }));
          if (s !== shown) setTheme(s);
        }}
        reset={() => setL({ light: grounds.light.today.l, dark: grounds.dark.today.l })}
      />
    </>
  );
}

// ---------- The panel ----------

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  const group = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={group}
      className="nh-choice"
      role="radiogroup"
      aria-label={label}
      onKeyDown={(e) => {
        const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!by) return;
        e.preventDefault();
        const to = (options.findIndex(([v]) => v === value) + by + options.length) % options.length;
        onChange(options[to][0]);
        (group.current?.children[to] as HTMLElement | undefined)?.focus();
      }}
    >
      {options.map(([v, text]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} tabIndex={value === v ? 0 : -1} onClick={() => onChange(v)}>
          {text}
        </button>
      ))}
    </div>
  );
}

const ratio = (a: Rgb, b: Rgb) => `${wcag(a, b).toFixed(2)}:1`;

/** One theme's lightness. The input runs on thousandths so it can rest on today's value (0.321 is off the 0.005 grid);
 *  a drag goes to the nearest step, or to today's value where that's nearer, and the keys go from step to step. */
function Lightness({ shade, value, ground, active, onMove }: { shade: Shade; value: number; ground: Ground; active: boolean; onMove: (n: number) => void }) {
  const range = RANGE[shade];
  const today = ground.today.l;
  const stroke = toSrgb({ ...ground.today, l: value });
  const name = shade === "light" ? "Light" : "Dark";
  const at = (n: number) => (n - range.min) / (range.max - range.min);
  const snap = (n: number) => {
    const step = round(Math.round(n / STEP) * STEP);
    return Math.abs(n - today) < Math.abs(n - step) ? today : step;
  };
  const key = (e: React.KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key];
    let n: number;
    if (by) {
      // From off the grid the first step lands on it, in the direction pressed.
      const on = by > 0 ? Math.floor(value / STEP + 1e-6) : Math.ceil(value / STEP - 1e-6);
      n = (on + by * (e.shiftKey && Math.abs(by) === 1 ? 10 : 1)) * STEP;
    } else if (e.key === "Home") n = range.min;
    else if (e.key === "End") n = range.max;
    else return;
    e.preventDefault();
    onMove(round(clamp(n, range)));
  };
  return (
    <div className="nh-lightness" data-active={active || undefined}>
      <label className="nh-line" htmlFor={`nh-${shade}`}>
        <span>{name}</span>
        <output htmlFor={`nh-${shade}`}>{value.toFixed(3)}</output>
      </label>
      <div className="nh-slide">
        <i aria-hidden className="nh-today" style={{ ["--at" as string]: at(today) }} />
        <input
          id={`nh-${shade}`}
          type="range"
          min={range.min}
          max={range.max}
          step={0.001}
          value={value}
          aria-label={`${name}: the hover stroke's lightness`}
          aria-valuetext={value.toFixed(3)}
          onKeyDown={key}
          onChange={(e) => onMove(snap(e.currentTarget.valueAsNumber))}
        />
      </div>
      <dl>
        <div>
          <dt>vs the note</dt>
          <dd data-on-note>{ratio(stroke, ground.note)}</dd>
        </div>
        <div>
          <dt>vs the stroke at rest</dt>
          <dd data-on-rest>{ratio(stroke, ground.rest)}</dd>
        </div>
      </dl>
    </div>
  );
}

function Panel({
  id, setId, samples, grounds, l, move, reset, theme, setTheme, shown, hold, setHold,
}: {
  id: string;
  setId: (id: string) => void;
  samples: Props["samples"];
  grounds: Record<Shade, Ground>;
  l: Record<Shade, number>;
  move: (s: Shade, n: number) => void;
  reset: () => void;
  theme: Theme;
  setTheme: (t: Theme) => void;
  shown: Shade;
  hold: Hold;
  setHold: (h: Hold) => void;
}) {
  const [open, setOpen] = useState(true);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [copied, setCopied] = useState<"yes" | "by hand" | null>(null);
  const box = useRef<HTMLElement>(null);
  const hand = useRef<HTMLTextAreaElement>(null);
  const toggled = useRef(false);
  const drag = useRef<{ id: number; dx: number; dy: number; minX: number; maxX: number; minY: number; maxY: number } | null>(null);
  const text = `Note hover stroke: light ${l.light.toFixed(3)} (today ${grounds.light.today.l.toFixed(3)}), dark ${l.dark.toFixed(3)} (today ${grounds.dark.today.l.toFixed(3)}).`;

  // A resize puts it back in its corner, so it's never off the screen.
  useEffect(() => {
    const home = () => setPos({ x: 0, y: 0 });
    window.addEventListener("resize", home);
    return () => window.removeEventListener("resize", home);
  }, []);
  useEffect(() => {
    if (copied !== "yes") return;
    const t = setTimeout(() => setCopied(null), 1500);
    return () => clearTimeout(t);
  }, [copied]);
  // Refused: the text, selected, to copy by hand; selected again when a slider moves under it.
  useEffect(() => {
    const t = hand.current;
    if (copied !== "by hand" || !t) return;
    if (document.activeElement?.getAttribute("type") !== "range") t.focus({ preventScroll: true });
    t.setSelectionRange(0, t.value.length);
  }, [copied, text]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied("yes");
    } catch {
      setCopied("by hand");
    }
  };
  const toggle = (on: boolean) => {
    toggled.current = true;
    setPos({ x: 0, y: 0 });
    setOpen(on);
  };
  const focusIn = (el: HTMLElement | null) => {
    if (el && toggled.current) el.focus({ preventScroll: true });
    if (el) toggled.current = false;
  };

  if (!open)
    return (
      <button ref={focusIn} type="button" className="nh-show" onClick={() => toggle(true)}>
        Show panel
      </button>
    );
  return (
    <section ref={box} className="nh-panel" aria-label="Note hover stroke" style={{ translate: `${pos.x}px ${pos.y}px` }}>
      <div
        className="nh-head"
        onPointerDown={(e) => {
          const r = box.current?.getBoundingClientRect();
          if (!r || e.button !== 0 || (e.target as Element).closest("button")) return;
          drag.current = {
            id: e.pointerId, dx: pos.x - e.clientX, dy: pos.y - e.clientY,
            minX: pos.x - r.left, maxX: pos.x + innerWidth - r.right, minY: pos.y - r.top, maxY: pos.y + innerHeight - r.bottom,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (d?.id !== e.pointerId) return;
          setPos({ x: Math.min(d.maxX, Math.max(d.minX, d.dx + e.clientX)), y: Math.min(d.maxY, Math.max(d.minY, d.dy + e.clientY)) });
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        <b>Note hover stroke</b>
        <button ref={focusIn} type="button" onClick={() => toggle(false)}>
          Hide
        </button>
      </div>
      <div className="nh-body">
        {(["light", "dark"] as const).map((s) => (
          <Lightness key={s} shade={s} value={l[s]} ground={grounds[s]} active={s === shown} onMove={(n) => move(s, n)} />
        ))}
        <div className="nh-field">
          <span aria-hidden>Hold hover</span>
          <Choice<Hold> label="Hold hover" value={hold} onChange={setHold} options={[["off", "Off"], ["one", "One note"], ["all", "All notes"]]} />
        </div>
        <div className="nh-field">
          <span aria-hidden>Theme</span>
          <Choice<Theme> label="Theme" value={theme} onChange={setTheme} options={[["light", "Light"], ["dark", "Dark"], ["system", "System"]]} />
        </div>
        <label className="nh-field">
          <span>Contract</span>
          <select value={id} onChange={(e) => setId(e.target.value)}>
            {samples.map((s) => (
              <option key={s.id} value={s.id}>
                {SHORT[s.id] ?? s.label}
              </option>
            ))}
          </select>
        </label>
        <div className="nh-actions">
          <button type="button" onClick={reset}>
            Today’s values
          </button>
          <button type="button" onClick={copy}>
            {copied === "yes" ? "Copied" : "Copy values"}
          </button>
        </div>
        {copied === "by hand" && (
          <label className="nh-hand">
            <span>The clipboard was refused. Copy this by hand:</span>
            <textarea ref={hand} readOnly rows={2} value={text} />
          </label>
        )}
        <p role="status" className="nh-said">
          {copied === "yes" ? "Values copied" : ""}
        </p>
      </div>
    </section>
  );
}
