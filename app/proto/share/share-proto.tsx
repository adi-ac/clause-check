"use client";
// Prototype only (/proto/share, Dec 20): the page around the frame. The frame is an iframe of /proto/share/frame at
// exactly the chosen size (1440 × 900, 1200 × 630 or the window), so its media queries and fonts are the page's own and a
// screenshot of the frame is the image. The Tune card sets how Northwind's top reads (rework.ts), the open rule, the
// suggested decision, the not-found notes and the theme (sent to the frame by postMessage), and the frame reports the open note's edges, shown beside the frame
// and in the card. "Hide controls" leaves only the frame; Escape (on the page or in the frame) brings them back.
// The page scale (1.0–2.0) lays the page out at the frame's size times the scale and shrinks it back to the frame's
// size (the iframe at size × scale, scaled by 1 / scale inside a clip of the frame's size), so more fits in the image.
// A second, invisible frame (the probe) steps through every scale for the chosen rule and size and finds the smallest
// at which the open note's bottom edge is inside.
// Never merged to main: delete app/proto/share before the next merge of refine (its code stays in its commit).

import { useCallback, useEffect, useRef, useState } from "react";
import { writeClipboard } from "../../review/handoff.tsx";
import { LAYOUTS, type Layout } from "./rework.ts";
import { readConfig, START, type FrameMessage, type PageMessage, type ShareConfig, type ShareMeasure } from "./share-config.ts";
import "./share.css";

export interface RuleOption {
  id: string;
  title: string;
  state: "Flagged" | "Passed";
  clause: string;
  suggested: "counsel" | "handle" | null;
}

type Size = "1440x900" | "1200x630" | "window";
const SIZES: { id: Size; label: string; w?: number; h?: number }[] = [
  { id: "1440x900", label: "1440 × 900", w: 1440, h: 900 },
  { id: "1200x630", label: "1200 × 630", w: 1200, h: 630 },
  { id: "window", label: "Window" },
];
const START_SIZE: Size = "1200x630";
const SCALE: [number, number, number] = [1, 2, 0.05];
const START_SCALE = 1;
const SCALES = Array.from({ length: Math.round((SCALE[1] - SCALE[0]) / SCALE[2]) + 1 }, (_, i) => Math.round((SCALE[0] + i * SCALE[2]) * 100) / 100);
const fmt = (n: number) => n.toFixed(2);
/** What the smallest scale depends on (not the theme). */
const searchKey = (c: ShareConfig, w: number, h: number) => JSON.stringify([c.layout, c.rule, c.chosen, c.notFound, w, h]);
const ROUTE: Record<"counsel" | "handle", string> = { counsel: "Send to counsel", handle: "I’ll handle it" };

/** Whether the open note's bottom edge is inside the frame, in words, in the image's pixels (the frame reports its own,
 *  the page's at size × scale). */
/** The open rule's underline, by line of its clause, and the note's title against it, in words. */
function lineText(m: ShareMeasure | null) {
  if (!m?.quoteLine) return "Underline: no quote on the page";
  const nth = ["", "first", "second", "third", "fourth", "fifth"][m.quoteLine] ?? `${m.quoteLine}th`;
  return `Underline starts on the clause's ${nth} line; the note's title ${m.titleOnLine ? "sits on it" : "doesn't sit on it"} (${m.drummond ? "in Drummond" : "in the fallback font: the kit didn't load"})`;
}

function fit(m: ShareMeasure | null) {
  if (!m) return { inside: null, text: "Waiting for the frame" };
  if (m.bottom === null) return { inside: null, text: "No note is open" };
  const inside = m.bottom <= m.h;
  const k = m.scale ?? 1;
  const b = Math.round(m.bottom / k);
  const h = Math.round(m.h / k);
  return inside
    ? { inside: true, text: `Inside: the open note's bottom edge is at ${b}px of ${h}, ${Math.max(0, h - b)}px to spare` }
    : { inside: false, text: `Outside: the open note's bottom edge is at ${b}px, ${Math.max(1, b - h)}px below the frame's ${h}` };
}

export function ShareProto({ rules: byLayout, failures }: { rules: Record<Layout, RuleOption[]>; failures: Record<Layout, string[]> }) {
  const [cfg, setCfg] = useState<ShareConfig>(START);
  // The rule picker in the chosen layout's numbers (page.tsx, rework.ts).
  const rules = byLayout[cfg.layout];
  const [size, setSize] = useState<Size>(START_SIZE);
  const [scale, setScale] = useState(START_SCALE);
  const scaleRef = useRef(scale);
  scaleRef.current = scale;
  const [hidden, setHidden] = useState(false);
  const [m, setM] = useState<ShareMeasure | null>(null);
  const [src, setSrc] = useState<string | null>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const probe = useRef<HTMLIFrameElement>(null);
  const cfgRef = useRef(cfg);
  cfgRef.current = cfg;

  // The page is static, so ?s= is read here; the frame's src is set once, with the settings it starts on.
  useEffect(() => {
    const raw = new URLSearchParams(location.search).get("s");
    const c = readConfig(raw);
    let s: Size = START_SIZE;
    try {
      const o = raw ? JSON.parse(raw) : {};
      if (SIZES.some((x) => x.id === o.size)) s = o.size;
      if (typeof o.scale === "number" && SCALES.includes(o.scale)) setScale(o.scale);
    } catch {}
    setCfg(c);
    setSize(s);
    setSrc(`/proto/share/frame?c=${encodeURIComponent(JSON.stringify(c))}`);
  }, []);

  const sendTo = (w: Window | null | undefined, c: ShareConfig) => w?.postMessage({ type: "share-config", config: c } satisfies PageMessage, location.origin);
  const send = (c: ShareConfig) => {
    sendTo(frame.current?.contentWindow, c);
    sendTo(probe.current?.contentWindow, c);
  };
  useEffect(() => {
    const on = (e: MessageEvent<FrameMessage>) => {
      if (e.origin !== location.origin) return;
      const d = e.data;
      if (e.source === probe.current?.contentWindow) {
        if (d?.type === "share-ready") sendTo(probe.current?.contentWindow, cfgRef.current);
        return;
      }
      if (e.source !== frame.current?.contentWindow) return;
      if (d?.type === "share-ready") send(cfgRef.current);
      else if (d?.type === "share-rule") setCfg((c) => ({ ...c, rule: d.rule }));
      else if (d?.type === "share-measure") setM({ ...d.m, scale: scaleRef.current });
      else if (d?.type === "share-escape") setHidden(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setHidden(false);
    };
    window.addEventListener("message", on);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("message", on);
      window.removeEventListener("keydown", key);
    };
  }, []);

  // Every change goes to the frame and into ?s=.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    send(cfg);
    const url = new URL(location.href);
    const same = JSON.stringify(cfg) === JSON.stringify(START) && size === START_SIZE && scale === START_SCALE;
    if (same) url.searchParams.delete("s");
    else url.searchParams.set("s", JSON.stringify({ ...cfg, size, scale }));
    history.replaceState(history.state, "", url);
  }, [cfg, size, scale]);

  // The smallest scale that fits, from the probe: for each scale from 1.0 up, the probe is laid out at the frame's
  // size × that scale, and once its open note has stopped moving, its bottom edge is read against its height. Run again
  // whenever the rule, the decision, the not-found notes, the size or (for Window) the window's size changes.
  const [winSize, setWinSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    let t = 0;
    const on = () => {
      clearTimeout(t);
      t = window.setTimeout(() => setWinSize({ w: window.innerWidth, h: window.innerHeight }), 200);
    };
    on();
    window.addEventListener("resize", on);
    return () => {
      clearTimeout(t);
      window.removeEventListener("resize", on);
    };
  }, []);
  // Each result carries the settings it was measured for, so a result for other settings never shows (as "measuring…").
  const [found, setFound] = useState<{ key: string; at: number | null } | null>(null);
  const run = useRef(0);
  const search = useCallback(async (c: ShareConfig, w: number, h: number) => {
    const id = ++run.current;
    const el = probe.current;
    if (!el || !w || !h) return;
    const key = searchKey(c, w, h);
    const frames = (n: number) => new Promise<void>((res) => {
      const step = () => (n-- <= 0 ? res() : requestAnimationFrame(step));
      requestAnimationFrame(step);
    });
    const read = () => {
      const doc = el.contentDocument;
      const win = el.contentWindow;
      const note = doc?.querySelector<HTMLElement>(`[data-note="${CSS.escape(c.rule)}"] > div`);
      return note && win ? { bottom: note.getBoundingClientRect().bottom, h: win.innerHeight } : null;
    };
    sendTo(el.contentWindow, c);
    await frames(6);
    for (const s of SCALES) {
      if (id !== run.current) return;
      el.style.width = `${w * s}px`;
      el.style.height = `${h * s}px`;
      // Settled: the same reading on three frames running (Margin places its notes on a ResizeObserver).
      let last = "";
      let same = 0;
      for (let i = 0; i < 40 && same < 3; i++) {
        await frames(1);
        const r = JSON.stringify(read());
        same = r === last ? same + 1 : 0;
        last = r;
      }
      if (id !== run.current) return;
      const r = read();
      if (r && r.bottom <= r.h) {
        setFound({ key, at: s });
        return;
      }
    }
    setFound({ key, at: null });
  }, []);
  const sizeNow = SIZES.find((x) => x.id === size)!;
  const probeW = sizeNow.w ?? winSize.w;
  const probeH = sizeNow.h ?? winSize.h;
  const [probeReady, setProbeReady] = useState(false);
  useEffect(() => {
    if (probeReady) search(cfg, probeW, probeH);
    // The theme doesn't move the note, so it doesn't start a search.
  }, [probeReady, cfg.layout, cfg.rule, cfg.chosen, cfg.notFound, probeW, probeH, search]); // eslint-disable-line react-hooks/exhaustive-deps

  const sz = sizeNow;
  const smallest = found && found.key === searchKey(cfg, probeW, probeH) ? { state: "done" as const, at: found.at } : null;
  const f = fit(m);
  const smallestText =
    !smallest
      ? "Smallest scale that fits: measuring…"
      : smallest.at === null
        ? `Smallest scale that fits: none up to ${fmt(SCALE[1])}`
        : `Smallest scale that fits: ${fmt(smallest.at)}${probeW ? ` (laid out at ${Math.round(probeW * smallest.at)} × ${Math.round(probeH * smallest.at)})` : ""}`;
  const rule = rules.find((r) => r.id === cfg.rule);

  return (
    <div className="share-backdrop">
      <div className={size === "window" ? "" : "share-stage"} data-hidden={hidden || undefined}>
        {src && (
          // The clip is the frame (the image); the page inside is laid out at its size × the scale and shrunk back.
          <div className="share-clip" data-window={size === "window" || undefined} style={sz.w ? { width: sz.w, height: sz.h } : undefined}>
            <iframe
              ref={frame}
              src={src}
              title="Margin on Northwind, for the share image"
              className="share-frame"
              style={{
                width: sz.w ? sz.w * scale : `calc(100vw * ${scale})`,
                height: sz.h ? sz.h * scale : `calc(100dvh * ${scale})`,
                transform: scale === 1 ? undefined : `scale(${1 / scale})`,
              }}
            />
          </div>
        )}
        {src && (
          <iframe
            ref={probe}
            src={src}
            title="Probe"
            aria-hidden
            tabIndex={-1}
            className="share-probe"
            onLoad={() => setProbeReady(true)}
          />
        )}
        {!hidden && size !== "window" && (
          <aside className="share-beside" aria-live="polite">
            <p className="share-beside-size">
              {sz.label} · {cfg.theme === "light" ? "Light" : "Dark"}
            </p>
            <p className="share-beside-fit" data-inside={f.inside === null ? undefined : String(f.inside)}>
              {f.text}
            </p>
            <p className="share-beside-scale">
              Page scale {fmt(scale)}
              {scale !== 1 && sz.w ? ` (laid out at ${Math.round(sz.w * scale)} × ${Math.round(sz.h! * scale)})` : ""}
            </p>
            <p className="share-beside-scale">{smallestText}</p>
            <p className="share-beside-scale">{lineText(m)}</p>
          </aside>
        )}
      </div>
      {!hidden && (
        <Tune
          rules={rules}
          failures={failures[cfg.layout]}
          cfg={cfg}
          setCfg={setCfg}
          size={size}
          setSize={setSize}
          scale={scale}
          setScale={setScale}
          smallestText={smallestText}
          smallestAt={smallest?.state === "done" ? smallest.at : null}
          layoutAt={sz.w ? `${Math.round(sz.w * scale)} × ${Math.round(sz.h! * scale)}` : null}
          fitText={f.text}
          inside={f.inside}
          onHide={() => setHidden(true)}
          copyText={() =>
            [
              "From /proto/share (Margin on Northwind for the share image; the contract, the key and the saved run unchanged)",
              `  Frame: ${sz.label}${sz.w ? "" : ` (${m?.w ?? "?"} × ${m?.h ?? "?"})`}`,
              `  Contract top: ${LAYOUTS.find((l) => l.id === cfg.layout)?.label} (rework.ts; the contract's words, the key and the saved run unchanged)`,
              `  Open rule: ${rule?.id} ${rule?.title} (${rule?.state}, ${rule?.clause})`,
              `  Suggested decision: ${rule?.suggested ? `${ROUTE[rule.suggested]}, ${cfg.chosen ? "shown as chosen" : "not chosen"}` : "none (a passed rule)"}`,
              `  Not-found notes: ${cfg.notFound ? "shown" : "hidden"}`,
              `  Theme: ${cfg.theme === "light" ? "Light" : "Dark"}`,
              `  Page scale: ${fmt(scale)}${sz.w ? ` (laid out at ${Math.round(sz.w * scale)} × ${Math.round(sz.h! * scale)}, shrunk to ${sz.label})` : ""}`,
              `  ${f.text}`,
              `  ${smallestText}`,
              `  ${lineText(m)}`,
            ].join("\n")
          }
        />
      )}
    </div>
  );
}

// ---------- The Tune card ----------

function Tune({
  rules, failures, cfg, setCfg, size, setSize, scale, setScale, smallestText, smallestAt, layoutAt, fitText, inside, onHide, copyText,
}: {
  rules: RuleOption[];
  failures: string[];
  cfg: ShareConfig;
  setCfg: (f: (c: ShareConfig) => ShareConfig) => void;
  size: Size;
  setSize: (s: Size) => void;
  scale: number;
  setScale: (n: number) => void;
  smallestText: string;
  smallestAt: number | null;
  layoutAt: string | null;
  fitText: string;
  inside: boolean | null;
  onHide: () => void;
  copyText: () => string;
}) {
  const [shown, setShown] = useState(true);
  const [wide, setWide] = useState(true);
  const panel = useRef<HTMLElement>(null);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [dim, setDim] = useState(false);
  const [copied, setCopied] = useState(false);
  const drag = useRef<{ id: number; x: number; y: number; ox: number; oy: number } | null>(null);
  const posRef = useRef(pos);
  posRef.current = pos;
  useEffect(() => {
    setShown(new URLSearchParams(location.search).get("tune") !== "0");
    const mq = window.matchMedia("(min-width: 768px)");
    const on = () => setWide(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  useEffect(() => {
    const el = panel.current;
    if (!shown || !el) return;
    const head = el.querySelector<HTMLElement>(".share-tune-head");
    const down = (e: PointerEvent) => {
      e.stopPropagation();
      if (!wide || !head || !head.contains(e.target as Node) || (e.target as Element).closest("button, input")) return;
      drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, ox: posRef.current.x, oy: posRef.current.y };
      head.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      const d = drag.current;
      if (!d || d.id !== e.pointerId) return;
      const mx = window.innerWidth / 2 - 48;
      const my = window.innerHeight / 2 - 48;
      setPos({ x: Math.max(-mx, Math.min(mx, d.ox + e.clientX - d.x)), y: Math.max(-my, Math.min(my, d.oy + e.clientY - d.y)) });
    };
    const up = (e: PointerEvent) => {
      if (drag.current?.id === e.pointerId) drag.current = null;
    };
    el.addEventListener("pointerdown", down);
    head?.addEventListener("pointermove", move);
    head?.addEventListener("pointerup", up);
    head?.addEventListener("pointercancel", up);
    return () => {
      el.removeEventListener("pointerdown", down);
      head?.removeEventListener("pointermove", move);
      head?.removeEventListener("pointerup", up);
      head?.removeEventListener("pointercancel", up);
    };
  }, [shown, wide]);

  async function copyValues() {
    await writeClipboard(copyText());
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  }
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  const rule = rules.find((r) => r.id === cfg.rule);
  const edited = JSON.stringify(cfg) !== JSON.stringify(START) || size !== START_SIZE || scale !== START_SCALE;

  return (
    <>
      <button type="button" className="share-tune-toggle" aria-expanded={shown} aria-controls="sh-tune" data-active={shown ? "" : undefined} onClick={(e) => { stop(e); setShown(!shown); }}>
        Tune
      </button>
      {shown && (
        <section
          id="sh-tune"
          ref={panel}
          className="share-tune"
          aria-label="Share image controls"
          data-dim={dim ? "" : undefined}
          onClick={stop}
          style={wide ? { transform: `translate(calc(-50% + ${pos.x}px), calc(-50% + ${pos.y}px))`, zIndex: 2147483646 } : { transform: "none", zIndex: 2147483646 }}
        >
          <div className="share-tune-head">
            <span>Tune <b>the share image</b>{edited ? " · edited" : ""}</span>
            <span className="share-tune-tools">
              {wide && (pos.x !== 0 || pos.y !== 0) && <button type="button" onClick={() => setPos({ x: 0, y: 0 })}>Centre</button>}
              <button type="button" aria-pressed={dim} onClick={() => setDim((d) => !d)}>{dim ? "Undim" : "Dim"}</button>
              <button type="button" className="share-tune-close" onClick={() => setShown(false)} aria-label="Close controls">×</button>
            </span>
          </div>

          <fieldset className="share-tune-group">
            <legend>Contract top</legend>
            <div className="share-tune-seg" role="radiogroup" aria-label="Contract top">
              {LAYOUTS.map((l) => (
                <button key={l.id} type="button" role="radio" aria-checked={cfg.layout === l.id} data-active={cfg.layout === l.id ? "" : undefined} onClick={() => setCfg((c) => ({ ...c, layout: l.id }))}>
                  {l.label}
                </button>
              ))}
            </div>
            <p className="share-tune-note">
              {cfg.layout === "merged" ? "§1.1 Term and Renewal: one paragraph, reworded from Initial Term and Renewal, both quotes word for word." : "§1.1 Initial Term, §1.2 Renewal."} Then §2.1 Definitions, §3.1 Access to the Services; §4 on as they are.
            </p>
            <p className="share-tune-note">
              {failures.length ? `Quotes that fail the check against the reworked text: ${failures.join("; ")}` : "Every quote passes the check word for word against the reworked text."}
            </p>
          </fieldset>

          <fieldset className="share-tune-group">
            <legend>Open note</legend>
            <label className="share-tune-label" htmlFor="sh-rule">Rule</label>
            <select id="sh-rule" value={cfg.rule} onChange={(e) => setCfg((c) => ({ ...c, rule: e.target.value }))}>
              {rules.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title} · {r.state}, {r.clause}
                </option>
              ))}
            </select>
            <label className="share-tune-check">
              <input type="checkbox" checked={cfg.chosen} disabled={!rule?.suggested} onChange={(e) => setCfg((c) => ({ ...c, chosen: e.target.checked }))} />
              Suggested decision chosen{rule?.suggested ? ` (${ROUTE[rule.suggested]})` : ""}
            </label>
            {!rule?.suggested && <p className="share-tune-note">A passed rule has no decision.</p>}
            <label className="share-tune-check">
              <input type="checkbox" checked={cfg.notFound} onChange={(e) => setCfg((c) => ({ ...c, notFound: e.target.checked }))} />
              Show the not-found notes
            </label>
            <p className="share-tune-note">A rule cited in §1 shows the page from its top; any other scrolls to its words, as the review does.</p>
          </fieldset>

          <fieldset className="share-tune-group">
            <legend>Theme</legend>
            <div className="share-tune-seg" role="radiogroup" aria-label="Theme">
              {(["light", "dark"] as const).map((t) => (
                <button key={t} type="button" role="radio" aria-checked={cfg.theme === t} data-active={cfg.theme === t ? "" : undefined} onClick={() => setCfg((c) => ({ ...c, theme: t }))}>
                  {t === "light" ? "Light" : "Dark"}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="share-tune-group">
            <legend>Frame</legend>
            <div className="share-tune-seg" role="radiogroup" aria-label="Frame size">
              {SIZES.map((s) => (
                <button key={s.id} type="button" role="radio" aria-checked={size === s.id} data-active={size === s.id ? "" : undefined} onClick={() => setSize(s.id)}>
                  {s.label}
                </button>
              ))}
            </div>
            <label className="share-tune-label" htmlFor="sh-scale">
              Page scale <output>{`${fmt(scale)}${layoutAt && scale !== 1 ? ` · laid out at ${layoutAt}` : ""}${scale === START_SCALE ? " · start" : ""}`}</output>
            </label>
            <input id="sh-scale" type="range" min={SCALE[0]} max={SCALE[1]} step={SCALE[2]} value={scale} onChange={(e) => setScale(Math.round(Number(e.target.value) * 100) / 100)} />
            <p className="share-tune-note share-smallest">
              {smallestText}
              {smallestAt !== null && smallestAt !== scale && (
                <button type="button" className="share-use" onClick={() => setScale(smallestAt)}>Use {fmt(smallestAt)}</button>
              )}
            </p>
            <p className="share-tune-readout share-readout" data-inside={inside === null ? undefined : String(inside)}>{fitText}</p>
          </fieldset>

          <div className="share-tune-actions">
            <button type="button" onClick={onHide}>Hide controls</button>
            <button type="button" onClick={copyValues}>{copied ? "Copied" : "Copy values"}</button>
            <button type="button" onClick={() => { setCfg(() => START); setSize(START_SIZE); setScale(START_SCALE); }} disabled={!edited}>Start values</button>
          </div>
          <p className="share-tune-note">Hide controls leaves only the frame; Escape brings them back. The frame is the page at exactly its size: a screenshot of it is the image.</p>
        </section>
      )}
    </>
  );
}
