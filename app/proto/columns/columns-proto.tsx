"use client";
// Prototype only (/proto/columns, Dec 21): Margin's desktop columns. The real review (/review?run=northwind) in a
// same-origin frame exactly as wide as the chosen width, so its media queries are that width's; one Flagged note open
// (Auto-renewal term ≤ 12 months, §3.2). The variants are CSS rules keyed to data-cols on the frame's <html>
// (variants.ts). The readout measures the frame; a second, hidden frame at the same width measures all four variants
// for the comparison table. The picker and the panel are this page's own chrome. Keys: 1–4 pick a variant, ← and →
// step through them, T shows or hides the panel. Never merged to main: delete app/proto/columns before the next merge
// of refine.

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { applyTo, byId, checks, measure, VARIANTS, type Measure, type Params, type VariantId } from "./variants.ts";
import "./columns.css";

const SRC = "/review?run=northwind";
const RULE = "r1";
const WIDTHS = [1280, 1366, 1376, 1440, 1512, 1728, 1920] as const;
type Width = (typeof WIDTHS)[number] | "window";
const START_WIDTH: Width = 1376;
const startParams = () => Object.fromEntries(VARIANTS.map((v) => [v.id, v.start])) as Record<VariantId, Params>;

/** Opens the rule's note in a frame once the review has hydrated (a click before then does nothing), then stops. */
function openNote(frame: HTMLIFrameElement, onOpen: () => void) {
  let tries = 0;
  const id = window.setInterval(() => {
    const doc = frame.contentDocument;
    if (!doc || ++tries > 100) return window.clearInterval(id);
    if (doc.querySelector(`[data-note="${RULE}"] > div`)) {
      window.clearInterval(id);
      onOpen();
      return;
    }
    doc.querySelector<HTMLButtonElement>(`[data-note="${RULE}"] > button`)?.click();
  }, 200);
  return () => window.clearInterval(id);
}

const frames = (win: Window, n: number) =>
  new Promise<void>((res) => {
    const step = () => (n-- <= 0 ? res() : win.requestAnimationFrame(step));
    win.requestAnimationFrame(step);
  });

const px = (n: number | null) => (n === null ? "–" : `${n}`);

export function ColumnsProto() {
  const [v, setV] = useState<VariantId>("today");
  const [w, setW] = useState<Width>(START_WIDTH);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [params, setParams] = useState(startParams);
  const [panel, setPanel] = useState(true);
  const [m, setM] = useState<Measure | null>(null);
  const [table, setTable] = useState<{ key: string; rows: Partial<Record<VariantId, Measure>> } | null>(null);
  const [ready, setReady] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const probe = useRef<HTMLIFrameElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const live = useRef({ v, params, theme });
  live.current = { v, params, theme };

  // ?v=, ?w=, ?theme= and ?p= on load (the page is static, so in the browser); every change goes back into the URL.
  useLayoutEffect(() => {
    const q = new URLSearchParams(location.search);
    const qv = q.get("v");
    if (VARIANTS.some((x) => x.id === qv)) setV(qv as VariantId);
    const qw = q.get("w");
    if (qw === "window") setW("window");
    else if (WIDTHS.includes(Number(qw) as (typeof WIDTHS)[number])) setW(Number(qw) as Width);
    if (q.get("theme") === "dark") setTheme("dark");
    try {
      const p = JSON.parse(q.get("p") ?? "null");
      if (p && typeof p === "object") setParams((cur) => ({ ...cur, ...p }));
    } catch {}
    if (q.get("tune") === "0") setPanel(false);
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    const url = new URL(location.href);
    url.searchParams.set("v", v);
    url.searchParams.set("w", String(w));
    url.searchParams.set("theme", theme);
    const changed = Object.fromEntries(VARIANTS.filter((x) => JSON.stringify(params[x.id]) !== JSON.stringify(x.start)).map((x) => [x.id, params[x.id]]));
    if (Object.keys(changed).length) url.searchParams.set("p", JSON.stringify(changed));
    else url.searchParams.delete("p");
    history.replaceState(history.state, "", url);
  }, [ready, v, w, theme, params]);

  // The stage's size, for fitting a frame wider than the window (scaled down; it still lays out at its width).
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const fw = w === "window" ? box.w : w;
  const scale = fw && box.w ? Math.min(1, box.w / fw) : 1;
  const fh = box.h ? Math.floor(box.h / scale) : 900;

  // The frame: the variant and theme on its <html> whenever they change, and the readout every 200ms it differs.
  const apply = useCallback((el: HTMLIFrameElement | null) => {
    const doc = el?.contentDocument;
    if (doc?.head) applyTo(doc, live.current.v, live.current.params, live.current.theme);
  }, []);
  useEffect(() => apply(frame.current), [apply, v, params, theme]);
  const [loaded, setLoaded] = useState(0);
  useEffect(() => {
    const el = frame.current;
    if (!el || !loaded) return;
    apply(el);
    const stop = openNote(el, () => {});
    let last = "";
    const id = window.setInterval(() => {
      const doc = el.contentDocument;
      if (!doc) return;
      apply(el);
      const r = measure(doc);
      const k = JSON.stringify(r);
      if (k !== last) {
        last = k;
        setM(r);
      }
    }, 200);
    return () => {
      stop();
      window.clearInterval(id);
    };
  }, [loaded, apply]);

  // The comparison: the hidden frame at the same width, each variant in turn, measured once it has settled.
  const [probeReady, setProbeReady] = useState(false);
  const run = useRef(0);
  const tableKey = JSON.stringify([fw, params]);
  useEffect(() => {
    const el = probe.current;
    if (!el || !probeReady || !fw) return;
    const id = ++run.current;
    const t = window.setTimeout(async () => {
      const doc = el.contentDocument;
      const win = el.contentWindow;
      if (!doc || !win) return;
      const rows: Partial<Record<VariantId, Measure>> = {};
      for (const x of VARIANTS) {
        applyTo(doc, x.id, params, "light");
        let last = "";
        for (let i = 0, same = 0; i < 30 && same < 3; i++) {
          await frames(win, 1);
          const k = JSON.stringify(measure(doc, false));
          same = k === last ? same + 1 : 0;
          last = k;
        }
        if (id !== run.current) return;
        const r = measure(doc);
        if (r) rows[x.id] = r;
      }
      setTable({ key: JSON.stringify([fw, params]), rows });
    }, 150);
    return () => window.clearTimeout(t);
  }, [probeReady, fw, params]);

  // Keys: 1–4, ← and →, T. Not while a slider or a button in the panel has focus for its own arrows.
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, select, textarea")) return;
      const i = VARIANTS.findIndex((x) => x.id === v);
      if (/^[1-4]$/.test(e.key)) setV(VARIANTS[Number(e.key) - 1].id);
      else if (e.key === "ArrowRight") setV(VARIANTS[(i + 1) % VARIANTS.length].id);
      else if (e.key === "ArrowLeft") setV(VARIANTS[(i + VARIANTS.length - 1) % VARIANTS.length].id);
      else if (e.key === "t" || e.key === "T") setPanel((p) => !p);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", on);
    // The frame's own keys too, so the picker answers wherever focus is.
    const doc = frame.current?.contentDocument;
    doc?.addEventListener("keydown", on);
    return () => {
      window.removeEventListener("keydown", on);
      doc?.removeEventListener("keydown", on);
    };
  }, [v, loaded]);

  const variant = byId(v);
  const c = m ? checks(m) : null;
  const rows = table && table.key === tableKey ? table.rows : null;

  return (
    <div className="cols-page">
      <header className="cols-bar">
        <div className="cols-bar-row">
          <div className="cols-seg" role="radiogroup" aria-label="Variant">
            {VARIANTS.map((x, i) => (
              <button key={x.id} type="button" role="radio" aria-checked={v === x.id} onClick={() => setV(x.id)}>
                <span className="cols-key">{i + 1}</span>
                {x.name}
              </button>
            ))}
          </div>
          <div className="cols-seg" role="radiogroup" aria-label="Frame width">
            {[...WIDTHS, "window" as const].map((x) => (
              <button key={x} type="button" role="radio" aria-checked={w === x} onClick={() => setW(x)}>
                {x === "window" ? "Window" : x}
              </button>
            ))}
          </div>
          <div className="cols-seg" role="radiogroup" aria-label="Theme">
            {(["light", "dark"] as const).map((x) => (
              <button key={x} type="button" role="radio" aria-checked={theme === x} onClick={() => setTheme(x)}>
                {x === "light" ? "Light" : "Dark"}
              </button>
            ))}
          </div>
          <button type="button" className="cols-tune-toggle" aria-pressed={panel} onClick={() => setPanel((p) => !p)}>
            Tune
          </button>
        </div>
        <p className="cols-axis">
          <b>{variant.name}</b> · {variant.axis}
          <span className="cols-dim">
            {" "}
            · frame {fw || "…"} × {fh}
            {scale < 1 ? `, shown at ${Math.round(scale * 100)}%` : ""}
          </span>
        </p>
        <Readout m={m} c={c} />
      </header>

      <div ref={stage} className="cols-stage">
        {box.w > 0 && (
          <div className="cols-clip" style={{ width: fw * scale, height: fh * scale }}>
            <iframe
              ref={frame}
              src={SRC}
              title="The review, Northwind, at the chosen width"
              className="cols-frame"
              style={{ width: fw, height: fh, transform: scale < 1 ? `scale(${scale})` : undefined }}
              onLoad={() => setLoaded((n) => n + 1)}
            />
          </div>
        )}
      </div>
      {fw > 0 && (
        <iframe
          ref={probe}
          src={SRC}
          title="Measuring frame"
          aria-hidden
          tabIndex={-1}
          className="cols-probe"
          style={{ width: fw, height: 900 }}
          onLoad={(e) => openNote(e.currentTarget, () => setProbeReady(true))}
        />
      )}

      {panel && (
        <Tune
          v={v}
          params={params}
          setParams={setParams}
          onClose={() => setPanel(false)}
          rows={rows}
          width={fw}
          m={m}
        />
      )}
    </div>
  );
}

function Readout({ m, c }: { m: Measure | null; c: ReturnType<typeof checks> | null }) {
  if (!m || !c) return <p className="cols-readout cols-dim">Measuring the frame…</p>;
  const mark = (ok: boolean) => <span className={ok ? "cols-ok" : "cols-bad"}>{ok ? "✓" : "✗"}</span>;
  return (
    <dl className="cols-readout" aria-live="polite">
      <div>
        <dt>Outer margins</dt>
        <dd>
          {m.left} · {m.right} {mark(c.equal)}
        </dd>
      </div>
      <div>
        <dt>Contract off centre</dt>
        <dd>
          {m.offset} {mark(c.centred)}
          {m.area !== m.win ? <span className="cols-dim"> (window {m.offsetWin}, scrollbar {Math.round(m.win - m.area)})</span> : null}
        </dd>
      </div>
      <div>
        <dt>Sidebar · contract · notes</dt>
        <dd>
          {m.side} · {m.contract} · {m.notes}
        </dd>
      </div>
      <div>
        <dt>Gaps</dt>
        <dd>
          {m.gapSide} · {m.gapNotes}
        </dd>
      </div>
      <div>
        <dt>Characters a line</dt>
        <dd>
          {px(m.cpl)}
          <span className="cols-dim">
            {" "}
            (longest {px(m.cplMax)}, {m.drummond ? "Drummond" : "fallback font: the kit didn't load"})
          </span>
        </dd>
      </div>
      <div>
        <dt>Open note</dt>
        <dd>
          {m.noteFits === null ? "not open yet" : m.noteFits && !m.overlap && !m.clipped ? "fits" : "clips or overlaps"} {mark(c.fits)}
        </dd>
      </div>
      <div>
        <dt>Header on the columns</dt>
        <dd>
          {px(m.lockup)} · {px(m.switchEdge)} {mark(c.header)}
        </dd>
      </div>
    </dl>
  );
}

// ---------- The panel: the variant's numbers, Copy values, Start values, and all four at this width ----------

function Tune({
  v, params, setParams, onClose, rows, width, m,
}: {
  v: VariantId;
  params: Record<VariantId, Params>;
  setParams: (f: (p: Record<VariantId, Params>) => Record<VariantId, Params>) => void;
  onClose: () => void;
  rows: Partial<Record<VariantId, Measure>> | null;
  width: number;
  m: Measure | null;
}) {
  const variant = byId(v);
  const p = params[v];
  const set = (np: Params) => setParams((all) => ({ ...all, [v]: np }));
  const edited = JSON.stringify(p) !== JSON.stringify(variant.start);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const drag = useRef<{ id: number; x: number; y: number; ox: number; oy: number } | null>(null);
  const [copied, setCopied] = useState(false);

  const down = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as Element).closest("button")) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, ox: pos.x, oy: pos.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    setPos({ x: d.ox + e.clientX - d.x, y: d.oy + e.clientY - d.y });
  };
  const up = (e: React.PointerEvent<HTMLDivElement>) => {
    if (drag.current?.id === e.pointerId) drag.current = null;
  };

  async function copy() {
    const lines = [
      `From /proto/columns: ${variant.name} (${variant.axis}), at ${width} wide`,
      ...(variant.sliders.length
        ? [
            ...variant.sliders.map((s) => `  ${s.label}: ${s.get(p)}px`),
            `  Spare width goes to: ${p.spare === "gaps" ? "the narrower side's gap (outer margins equal)" : "that side's outer margin (columns hug the contract)"}`,
          ]
        : ["  Today's values (MARGIN_GRID in shared.tsx)"]),
      ...(m
        ? [
            `  Outer margins ${m.left} and ${m.right}; contract off centre ${m.offset}`,
            `  Sidebar ${m.side}, contract ${m.contract}, notes ${m.notes}; gaps ${m.gapSide} and ${m.gapNotes}`,
            `  ${m.cpl ?? "?"} characters a line (longest ${m.cplMax ?? "?"}), in ${m.drummond ? "Drummond" : "the fallback font"}`,
          ]
        : []),
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {}
  }

  return (
    <section className="cols-tune" aria-label="Column controls" style={{ translate: `${pos.x}px ${pos.y}px` }}>
      <div className="cols-tune-head" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <span>
          <b>{variant.name}</b>
          {edited ? " · edited" : ""}
        </span>
        <span className="cols-tune-tools">
          {(pos.x !== 0 || pos.y !== 0) && (
            <button type="button" onClick={() => setPos({ x: 0, y: 0 })}>
              Reset position
            </button>
          )}
          <button type="button" className="cols-tune-close" aria-label="Close the panel" onClick={onClose}>
            ×
          </button>
        </span>
      </div>

      {variant.sliders.length === 0 ? (
        <p className="cols-tune-note">Today has no numbers to tune: it's Margin's grid as it ships.</p>
      ) : (
        <div className="cols-tune-sliders">
          {variant.sliders.map((s) => {
            const id = `cols-${v}-${s.label.replace(/\W+/g, "-")}`;
            return (
              <div key={s.label} className="cols-tune-row">
                <label htmlFor={id}>
                  {s.label} <output htmlFor={id}>{s.get(p)}</output>
                </label>
                <input id={id} type="range" min={s.min} max={s.max} step={s.step ?? 1} value={s.get(p)} onChange={(e) => set(s.set(p, Number(e.target.value)))} />
              </div>
            );
          })}
          <div className="cols-tune-row">
            <span className="cols-tune-label">Spare width goes to</span>
            <div className="cols-seg cols-seg-sm" role="radiogroup" aria-label="Spare width goes to">
              {(["gaps", "margins"] as const).map((x) => (
                <button key={x} type="button" role="radio" aria-checked={p.spare === x} onClick={() => set({ ...p, spare: x })}>
                  {x === "gaps" ? "Inner gap" : "Outer margin"}
                </button>
              ))}
            </div>
            <p className="cols-tune-note">
              Inner gap keeps the outer margins equal; Outer margin keeps each column at its gap from the contract.
            </p>
          </div>
        </div>
      )}

      <div className="cols-tune-actions">
        <button type="button" onClick={copy}>{copied ? "Copied" : "Copy values"}</button>
        <button type="button" disabled={!edited} onClick={() => set(variant.start)}>
          Start values
        </button>
      </div>

      <details open>
      <summary className="cols-tune-h">All four at {width}</summary>
      {rows ? (
        <table className="cols-table">
          <thead>
            <tr>
              <th scope="col">Variant</th>
              <th scope="col" title="Outer margins, left and right">Margins</th>
              <th scope="col" title="Contract off centre">Off</th>
              <th scope="col" title="Sidebar, contract, notes">Columns</th>
              <th scope="col" title="Characters a line">Ch</th>
              <th scope="col" title="Note fits, header on the columns">OK</th>
            </tr>
          </thead>
          <tbody>
            {VARIANTS.map((x) => {
              const r = rows[x.id];
              const k = r ? checks(r) : null;
              return (
                <tr key={x.id} data-current={x.id === v || undefined}>
                  <th scope="row">{x.name}</th>
                  <td className={k && !k.equal ? "cols-bad" : ""}>{r ? `${r.left} · ${r.right}` : "–"}</td>
                  <td className={k && !k.centred ? "cols-bad" : ""}>{r ? r.offset : "–"}</td>
                  <td>{r ? `${r.side} · ${r.contract} · ${r.notes}` : "–"}</td>
                  <td>{r ? px(r.cpl) : "–"}</td>
                  <td>{k ? (k.fits && k.header ? <span className="cols-ok">✓</span> : <span className="cols-bad">✗</span>) : "–"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : (
        <p className="cols-tune-note">Measuring…</p>
      )}
      </details>
      <p className="cols-tune-note">Keys: 1–4 pick a variant, ← → step through them, T shows or hides this panel.</p>
    </section>
  );
}
