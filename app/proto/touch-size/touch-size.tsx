"use client";
// Prototype only (/proto/touch-size, Dec 21): on Adi's iPad every pill and button looks fatter than with a mouse at the
// same width. That's the app's own pointer: coarse sizing. This page shows the real review (ReviewScreen), 744 wide and
// up, with a switch: "Today" is production as it is; "Desktop sizes" (at first) draws every control at the size a mouse
// gets, its tap area kept about 44px tall by an invisible ::before. It's all CSS keyed to attributes on <html>
// (touch-size.css), so the change is instant and nothing remounts: the open note, the decisions and the scroll stay.
// No production file changes. Never merged to main: delete app/proto/touch-size before the next merge of refine.

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Playbook } from "../../../lib/pipeline/types.ts";
import ReviewScreen from "../../review/review-screen.tsx";
import { SHORT, type Props, type SampleProps } from "../../review/shared.tsx";
import "./touch-size.css";

type Size = "today" | "desktop";
type Theme = "light" | "dark" | "system";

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

export function TouchSize({ all, samples, playbook }: { all: Record<string, SampleProps>; samples: Props["samples"]; playbook: Playbook }) {
  const [id, setId] = useState("northwind");
  const [size, setSize] = useState<Size>("desktop");
  const [areas, setAreas] = useState(false);
  const [theme, setTheme] = useState<Theme>("system");
  const [ready, setReady] = useState(false);
  const wide = useMedia("(min-width: 744px)");
  const coarse = useMedia("(pointer: coarse)");

  // ?run=, ?size=today, ?areas=1 and ?theme= on load (the page is static), else the theme the reader has kept; every
  // change goes back into the URL, so a reload, or the header picker's own (it loads the page on the new ?run=), keeps it.
  useLayoutEffect(() => {
    const q = new URLSearchParams(location.search);
    const run = q.get("run");
    if (run && all[run]) setId(run);
    if (q.get("size") === "today") setSize("today");
    if (q.get("areas") === "1") setAreas(true);
    const t = q.get("theme") ?? document.documentElement.dataset.theme;
    if (t === "light" || t === "dark") setTheme(t);
    setReady(true);
  }, [all]);
  useEffect(() => {
    if (!ready) return;
    const url = new URL(location.href);
    url.searchParams.set("run", id);
    url.searchParams.set("size", size);
    url.searchParams.set("theme", theme);
    if (areas) url.searchParams.set("areas", "1");
    else url.searchParams.delete("areas");
    history.replaceState(history.state, "", url);
  }, [ready, id, size, areas, theme]);

  // The switch and the tint, on <html>, before paint.
  useLayoutEffect(() => {
    const h = document.documentElement;
    h.dataset.touchSize = size;
    h.toggleAttribute("data-tap-areas", areas);
    return () => {
      delete h.dataset.touchSize;
      h.removeAttribute("data-tap-areas");
    };
  }, [size, areas]);

  // Whether the open note's decision buttons take two rows (Dismiss under the others), for their tap areas: read again
  // when a note opens or its buttons change, and on a resize or the fonts arriving.
  useEffect(() => {
    if (!wide) return;
    const h = document.documentElement;
    const read = () => {
      const b = document.querySelectorAll<HTMLElement>("[data-note-bar] button[aria-pressed]");
      h.toggleAttribute("data-decisions-wrap", b.length > 1 && b[b.length - 1].offsetTop > b[0].offsetTop);
    };
    read();
    const mo = new MutationObserver(read);
    mo.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", read);
    document.fonts.addEventListener("loadingdone", read);
    return () => {
      mo.disconnect();
      window.removeEventListener("resize", read);
      document.fonts.removeEventListener("loadingdone", read);
      h.removeAttribute("data-decisions-wrap");
    };
  }, [wide]);

  // The theme on <html>, never kept, after the review mounts (its own switch applies the kept choice on mount). A tap on
  // the review's switch moves this one with it.
  useEffect(() => {
    if (!ready) return;
    const h = document.documentElement;
    if (theme === "system") delete h.dataset.theme;
    else h.dataset.theme = theme;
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
      const row = (e.target as Element | null)?.closest?.<HTMLElement>("[data-contracts-nav] a[data-contract]");
      const to = row?.dataset.contract;
      if (!to || !all[to] || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      e.stopPropagation();
      setId(to);
    };
    window.addEventListener("click", on, true);
    return () => window.removeEventListener("click", on, true);
  }, [all]);

  if (wide === null) return null;
  if (!wide) return <p className="ts-outside">Phones keep their own sizes. Open this page 744px wide or more.</p>;
  return (
    <>
      <ReviewScreen key={id} sample={all[id]} samples={samples} playbook={playbook} />
      <Panel {...{ id, setId, samples, size, setSize, areas, setAreas, theme, setTheme }} coarse={!!coarse} />
    </>
  );
}

// ---------- The panel ----------

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="ts-seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={value === o.id} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Panel({
  id, setId, samples, size, setSize, areas, setAreas, theme, setTheme, coarse,
}: {
  id: string;
  setId: (id: string) => void;
  samples: Props["samples"];
  size: Size;
  setSize: (s: Size) => void;
  areas: boolean;
  setAreas: (on: boolean) => void;
  theme: Theme;
  setTheme: (t: Theme) => void;
  coarse: boolean;
}) {
  const [shown, setShown] = useState(true);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const box = useRef<HTMLElement>(null);
  const drag = useRef<{ id: number; dx: number; dy: number; minX: number; maxX: number; minY: number; maxY: number } | null>(null);

  if (!shown)
    return (
      <button type="button" className="ts-show" onClick={() => setShown(true)}>
        Show panel
      </button>
    );
  return (
    <section ref={box} className="ts-panel" aria-label="Touch size controls" style={{ translate: `${pos.x}px ${pos.y}px` }}>
      <div
        className="ts-head"
        onPointerDown={(e) => {
          const r = box.current?.getBoundingClientRect();
          if (!r || (e.target as Element).closest("button")) return;
          // Kept on the screen, so its head can always be reached.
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
        <b>Touch sizes</b>
        <button type="button" className="ts-hide" onClick={() => setShown(false)}>
          Hide
        </button>
      </div>
      <Choice label="Control sizes" value={size} onChange={setSize} options={[{ id: "today", label: "Today" }, { id: "desktop", label: "Desktop sizes" }]} />
      {!coarse && <p className="ts-note">This device has a mouse, so both look the same. Open it on the iPad to compare.</p>}
      <button type="button" className="ts-check" role="switch" aria-checked={areas} onClick={() => setAreas(!areas)}>
        <span>Show tap areas</span>
        <span aria-hidden className="ts-knob" />
      </button>
      <div className="ts-row">
        <select aria-label="Contract" value={id} onChange={(e) => setId(e.target.value)}>
          {samples.map((s) => (
            <option key={s.id} value={s.id}>
              {SHORT[s.id] ?? s.label}
            </option>
          ))}
        </select>
        <Choice label="Theme" value={theme} onChange={setTheme} options={[{ id: "light", label: "Light" }, { id: "dark", label: "Dark" }, { id: "system", label: "System" }]} />
      </div>
    </section>
  );
}
