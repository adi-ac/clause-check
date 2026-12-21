"use client";
// Prototype only (/proto/picker-width, Dec 21): how wide the tablet contract picker's menu should be, 744 to 1279 wide.
// The real review (ReviewScreen) with the header's picker held open through PickerPreview (shared.tsx), which AppHeader
// passes to ContractPicker as `preview`; no copy of the menu is drawn. The slider sets --picker-menu-w on <html>, so the
// real menu takes it with its own limits (at least the pill, min-w-full; at most the screen less 24px). The panel
// measures the menu as drawn. "Try it" lets go of the hold: the real menu opens and closes with its own motion, and
// choosing a contract switches it here (a capturing listener catches the row before the picker's own navigation).
// The panel is this page's own. Never merged to main: delete app/proto/picker-width before the next merge of refine.

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Playbook } from "../../../lib/pipeline/types.ts";
import ReviewScreen from "../../review/review-screen.tsx";
import { PickerPreview, SHORT, type Props, type SampleProps } from "../../review/shared.tsx";
import "./picker-width.css";

const MIN = 180;
const MAX = 360;
const TODAY = 240;
const TABLET = "(min-width: 744px) and (max-width: 1279px)";
type Theme = "system" | "light" | "dark";
const fmt = (n: number) => n.toFixed(1);

type Measure = {
  /** The menu as drawn. */
  width: number;
  /** What holds it, if not the slider. */
  limit: "pill" | "screen" | null;
  pill: number;
  screen: number;
  /** The narrowest width at which every row's company and title fit on one line. */
  fit: number;
  /** Room to the right of the longest row's text at this width (negative: it wraps). */
  gap: number;
  /** The menu's bottom edge, so the panel can stay under it. */
  bottom: number;
} | null;

/** The menu's measures: its width and limits, and, from each row's text set on one line in a hidden copy inside the
 *  menu (same font and size), the narrowest width that fits them all: the longest text plus the row's and the menu's
 *  padding and the menu's edge. */
function measure(wanted: number): Measure {
  const menu = document.querySelector<HTMLElement>('[data-picker-menu="header"]');
  const pill = menu?.parentElement;
  const row = menu?.querySelector<HTMLElement>("[role=option]");
  if (!menu || !pill || !row) return null;
  const ms = getComputedStyle(menu);
  const rs = getComputedStyle(row);
  const probe = document.createElement("span");
  probe.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap;left:0;top:0";
  menu.append(probe);
  let longest = 0;
  for (const t of menu.querySelectorAll<HTMLElement>("[role=option] > span")) {
    probe.className = t.className.replace(/\bblock\b/, "");
    probe.textContent = t.textContent;
    longest = Math.max(longest, probe.getBoundingClientRect().width);
  }
  probe.remove();
  const rowPad = parseFloat(rs.paddingLeft) + parseFloat(rs.paddingRight);
  const menuPad = parseFloat(ms.paddingLeft) + parseFloat(ms.paddingRight) + parseFloat(ms.borderLeftWidth) + parseFloat(ms.borderRightWidth);
  const width = menu.getBoundingClientRect().width;
  const pillW = pill.getBoundingClientRect().width;
  const screen = document.documentElement.clientWidth - 24;
  const limit = Math.abs(width - wanted) < 0.05 ? null : width > wanted ? "pill" : "screen";
  const inner = row.getBoundingClientRect().width - rowPad;
  return {
    width: Math.round(width * 10) / 10,
    limit,
    pill: Math.round(pillW * 10) / 10,
    screen,
    fit: Math.ceil((longest + rowPad + menuPad) * 10) / 10,
    gap: Math.round((inner - longest) * 10) / 10,
    bottom: Math.round(menu.getBoundingClientRect().bottom),
  };
}

export function PickerWidth({ all, samples, playbook }: { all: Record<string, SampleProps>; samples: Props["samples"]; playbook: Playbook }) {
  const [id, setId] = useState("northwind");
  const [w, setW] = useState(TODAY);
  const [theme, setTheme] = useState<Theme>("system");
  const [tryIt, setTryIt] = useState(false);
  const [nonce, setNonce] = useState(0);
  const [tablet, setTablet] = useState<boolean | null>(null);
  const [m, setM] = useState<Measure>(null);
  // The menu's bottom as last seen (it's closed most of the time in Try it), so the panel never grows up over it.
  const [menuBottom, setMenuBottom] = useState(470);
  useEffect(() => {
    if (m) setMenuBottom(m.bottom);
  }, [m]);
  const [ready, setReady] = useState(false);
  const live = useRef({ w, tryIt });
  live.current = { w, tryIt };

  // ?run=, ?w=, ?theme=, ?try= on load (the page is static); every change goes back into the URL.
  useLayoutEffect(() => {
    const q = new URLSearchParams(location.search);
    const r = q.get("run");
    if (r && all[r]) setId(r);
    const qw = Number(q.get("w"));
    if (qw >= MIN && qw <= MAX) setW(qw);
    const t = q.get("theme");
    if (t === "light" || t === "dark") setTheme(t);
    if (q.get("try") === "1") setTryIt(true);
    setReady(true);
  }, [all]);
  useEffect(() => {
    if (!ready) return;
    const url = new URL(location.href);
    url.searchParams.set("run", id);
    url.searchParams.set("w", fmt(w));
    url.searchParams.set("theme", theme);
    if (tryIt) url.searchParams.set("try", "1");
    else url.searchParams.delete("try");
    history.replaceState(history.state, "", url);
  }, [ready, id, w, theme, tryIt]);

  // Tablet only.
  useEffect(() => {
    const mq = window.matchMedia(TABLET);
    const on = () => setTablet(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  // The width on the page; the theme on <html> (never kept: the header's switch keeps its own choice), applied after the
  // review (re)mounts, since its switch applies the kept choice on mount.
  useEffect(() => {
    document.documentElement.style.setProperty("--picker-menu-w", `${w}px`);
  }, [w]);
  useEffect(() => () => {
    document.documentElement.style.removeProperty("--picker-menu-w");
  }, []);
  useEffect(() => {
    const h = document.documentElement;
    if (theme === "system") delete h.dataset.theme;
    else h.dataset.theme = theme;
  }, [theme, id, tryIt, nonce]);

  // Measured as drawn, whenever it changes.
  useEffect(() => {
    let last = "";
    const t = window.setInterval(() => {
      const r = measure(live.current.w);
      const k = JSON.stringify(r);
      if (k !== last) {
        last = k;
        setM(r);
      }
    }, 150);
    return () => window.clearInterval(t);
  }, []);

  // Try it: a row chosen in the real menu (a click, or Enter or Space on the list) switches the contract here, and the
  // review remounts with the menu closed; the picker's own navigation never runs.
  const order = samples.map((s) => s.id);
  const choose = useCallback(
    (next: string) => {
      if (next === id) setNonce((n) => n + 1);
      else setId(next);
    },
    [id],
  );
  useEffect(() => {
    const menuRow = (t: EventTarget | null) => (t as Element | null)?.closest?.('[data-picker-menu="header"] [role=option]') as HTMLElement | null;
    const onClick = (e: MouseEvent) => {
      if (!live.current.tryIt) return;
      const li = menuRow(e.target);
      if (!li) return;
      e.preventDefault();
      e.stopPropagation();
      const i = [...(li.parentElement?.children ?? [])].indexOf(li);
      if (order[i]) choose(order[i]);
    };
    const onKey = (e: KeyboardEvent) => {
      if (!live.current.tryIt || (e.key !== "Enter" && e.key !== " ")) return;
      const list = (e.target as Element | null)?.closest?.('[data-picker-menu="header"] [role=listbox]');
      if (!list) return;
      const active = document.getElementById(list.getAttribute("aria-activedescendant") ?? "");
      if (!active) return;
      e.preventDefault();
      e.stopPropagation();
      const i = [...list.children].indexOf(active);
      if (order[i]) choose(order[i]);
    };
    window.addEventListener("click", onClick, true);
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [order, choose]);

  return (
    <>
      {tablet === false ? (
        <p className="pw-outside">The contract picker&apos;s menu is tablet only: open this page between 744 and 1279px wide.</p>
      ) : tablet ? (
        <PickerPreview.Provider value={!tryIt}>
          <ReviewScreen key={`${id}-${tryIt}-${nonce}`} sample={all[id]} samples={samples} playbook={playbook} />
        </PickerPreview.Provider>
      ) : null}
      {tablet && <Panel
        w={w}
        setW={setW}
        id={id}
        setId={setId}
        samples={samples}
        theme={theme}
        setTheme={setTheme}
        tryIt={tryIt}
        setTryIt={setTryIt}
        m={m}
        menuBottom={menuBottom}
      />}
    </>
  );
}

// ---------- The panel ----------

function Panel({
  w, setW, id, setId, samples, theme, setTheme, tryIt, setTryIt, m, menuBottom,
}: {
  w: number;
  setW: (n: number) => void;
  id: string;
  setId: (s: string) => void;
  samples: Props["samples"];
  theme: Theme;
  setTheme: (t: Theme) => void;
  tryIt: boolean;
  setTryIt: (b: boolean) => void;
  m: Measure;
  menuBottom: number;
}) {
  const [shown, setShown] = useState(true);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const drag = useRef<{ id: number; x: number; y: number; ox: number; oy: number } | null>(null);
  const [copied, setCopied] = useState<"" | "done" | "manual">("");
  const manual = useRef<HTMLTextAreaElement>(null);
  const clamp = (n: number) => Math.min(MAX, Math.max(MIN, Math.round(n * 10) / 10));
  const text = `Menu width: ${fmt(w)}px (today ${TODAY}px; fit ${m ? fmt(m.fit) : "?"}px)`;

  // The clipboard first (in the tap's own handler, as Safari needs); if it's refused, the text shows selected to copy by hand.
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied("done");
      window.setTimeout(() => setCopied(""), 1500);
    } catch {
      setCopied("manual");
    }
  }
  useEffect(() => {
    if (copied !== "manual") return;
    const t = manual.current;
    if (!t) return;
    t.focus();
    t.setSelectionRange(0, t.value.length);
  }, [copied]);

  const limitText = !m
    ? tryIt
      ? "The menu is closed: open it to measure it."
      : "Measuring…"
    : m.limit === "pill"
      ? `${fmt(m.width)}px: held at the pill's width (min-w-full), wider than the slider`
      : m.limit === "screen"
        ? `${fmt(m.width)}px: held at the screen less 24px (${m.screen}px), narrower than the slider`
        : `${fmt(m.width)}px, as the slider says`;

  if (!shown)
    return (
      <button type="button" className="pw-show" onClick={() => setShown(true)}>
        Show panel
      </button>
    );

  return (
    // At most the room under the menu (12px clear of it and of the screen's bottom), scrolling inside past that.
    <section className="pw-panel" aria-label="Menu width controls" style={{ translate: `${pos.x}px ${pos.y}px`, maxHeight: `max(200px, calc(100dvh - ${menuBottom + 24}px - env(safe-area-inset-bottom, 0px)))` }}>
      <div
        className="pw-head"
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
        onPointerCancel={() => (drag.current = null)}
      >
        <span>
          <b>Picker menu width</b> · tablet
        </span>
        <button type="button" className="pw-hide" onClick={() => setShown(false)}>
          Hide
        </button>
      </div>

      <div className="pw-row">
        <label htmlFor="pw-w">
          Width <output htmlFor="pw-w">{fmt(w)}px</output>
        </label>
        <input
          id="pw-w"
          type="range"
          min={MIN}
          max={MAX}
          step="any"
          value={w}
          aria-valuetext={`${fmt(w)} pixels`}
          onChange={(e) => setW(clamp(Math.round(Number(e.target.value))))}
          onKeyDown={(e) => {
            const step = e.shiftKey ? 10 : 1;
            const d = e.key === "ArrowRight" || e.key === "ArrowUp" ? step : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -step : 0;
            if (!d) return;
            e.preventDefault();
            setW(clamp(w + d));
          }}
        />
        <dl className="pw-read">
          <div>
            <dt>Menu</dt>
            <dd>{limitText}</dd>
          </div>
          <div>
            <dt>Fit</dt>
            <dd>
              {m ? `${fmt(m.fit)}px: every row's title on one line` : "–"}
              {m && (
                <button type="button" className="pw-btn pw-inline" onClick={() => setW(clamp(m.fit))}>
                  Use fit
                </button>
              )}
            </dd>
          </div>
          <div>
            <dt>Right gap</dt>
            <dd>{m ? (m.gap >= 0 ? `${fmt(m.gap)}px after the longest row's text` : `the longest row is ${fmt(-m.gap)}px too wide: it wraps`) : "–"}</dd>
          </div>
        </dl>
      </div>

      <div className="pw-two">
        <select id="pw-c" aria-label="Contract" value={id} onChange={(e) => setId(e.target.value)}>
          {samples.map((s) => (
            <option key={s.id} value={s.id}>
              {SHORT[s.id] ?? s.label}
            </option>
          ))}
        </select>
        <div className="pw-seg" role="radiogroup" aria-label="Theme">
          {(["light", "dark", "system"] as const).map((t) => (
            <button key={t} type="button" role="radio" aria-checked={theme === t} onClick={() => setTheme(t)}>
              {t === "light" ? "Light" : t === "dark" ? "Dark" : "System"}
            </button>
          ))}
        </div>
      </div>

      <div className="pw-actions">
        <button type="button" className="pw-btn" aria-pressed={tryIt} title={tryIt ? "The menu opens and closes as in the app; choosing a contract switches it here" : "The menu is held open; Try it lets it open and close as in the app"} onClick={() => setTryIt(!tryIt)}>
          {tryIt ? "Try it: on" : "Try it"}
        </button>
        <button type="button" className="pw-btn" disabled={w === TODAY} onClick={() => setW(TODAY)}>
          Today&apos;s 240px
        </button>
        <button type="button" className="pw-btn" onClick={copy}>
          {copied === "done" ? "Copied" : "Copy values"}
        </button>
      </div>
      {copied === "manual" && (
        <div className="pw-manual">
          <label htmlFor="pw-manual">The clipboard was refused: copy this by hand.</label>
          <textarea id="pw-manual" ref={manual} readOnly rows={2} value={text} onBlur={() => setCopied("")} />
        </div>
      )}
    </section>
  );
}
