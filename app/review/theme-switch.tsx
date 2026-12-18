"use client";
// The header's theme switch (Dec 9; docs/decisions/2026-12-09-dark-theme.md): System, Light and Dark as a radio
// group of three icon pills. System is the default and follows prefers-color-scheme live (the CSS does that on its
// own); Light or Dark is an override, kept in localStorage and set on <html> as data-theme; picking System clears
// it. The script in app/layout.tsx applies a kept override before first paint, so there's no flash.
// Switching by a click moves (Adi's pick, Dec 14, from /proto/motion2: E "Pill glides behind icons"; the Motion roles
// --motion-theme, --ease-theme, --motion-theme-fade): the page cross-fades through a View Transition, and in the switch
// the chosen pill and a copy of the icons in ink, clipped to it, glide to the new option, so each icon turns ink where
// the pill passes; the switch is a View Transition group of its own, shown live, so one pill shows, and its own colors
// move to the new theme's on the page's cross-fade. The real buttons keep the radiogroup; the pill and the copy are
// aria-hidden and take no taps. A change by keyboard doesn't move. Reduce motion: the cross-fade alone, shorter.

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { MS_VIEWBOX, SWITCH_PATHS } from "./icons.ts";
import { motionRoles, reducedMotion } from "./motion.ts";
import { THEME_EVENT } from "../edge-tint.tsx";

export type Theme = "system" | "light" | "dark";
export const THEME_KEY = "clausecheck-theme";
// The header's background in each theme (--color-page), for the browser chrome (<meta name="theme-color">).
const CHROME = { light: "#ffffff", dark: "#000000" };

// Each option's icon is SWITCH_PATHS[id] (icons.ts): Material Symbols Rounded, outlined, at weight 600, at every width.
const OPTIONS: { id: Theme; label: string }[] = [
  { id: "system", label: "System theme" },
  { id: "light", label: "Light theme" },
  { id: "dark", label: "Dark theme" },
];

// Each segment's box, from the switch's own roles (the same sums the flex row lays out), so the pill and the clip are
// right at every width without measuring. Which segment is chosen comes from <html> itself (--theme-at in globals.css:
// 0 System, 1 Light, 2 Dark, set by data-theme), not from React's state, so the pill is on the kept choice from the
// first paint, before the page hydrates (Dec 18: it showed System until then, the chosen icon looking dimmed).
const SEG_W = "(var(--switch-seg) + var(--switch-widen))";
const segLeft = (i: number | string) => `calc(var(--switch-track) + ${i} * (${SEG_W} + var(--switch-gap)))`;
const AT = "var(--theme-at, 0)";
const SEG_TOP = "calc(50% - var(--switch-seg) / 2)";
const clipTo = (i: number | string) => `inset(${SEG_TOP} calc(100% - ${segLeft(i)} - ${SEG_W}) ${SEG_TOP} ${segLeft(i)} round calc(var(--switch-seg) / 2))`;
// Each segment's classes: the copy's spans lay out as the real buttons do (whose classes are written out, for /system).
const SEG = "grid h-(--switch-seg) w-[calc(var(--switch-seg)+var(--switch-widen))] place-items-center rounded-full";

function readTheme(): Theme {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return t === "light" || t === "dark" ? t : "system";
  } catch {
    return "system";
  }
}

/** Set (or clear) the override on <html>, keep it, and point the browser chrome's color at the theme shown. */
function applyTheme(t: Theme) {
  const root = document.documentElement;
  if (t === "system") delete root.dataset.theme;
  else root.dataset.theme = t;
  try {
    if (t === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, t);
  } catch {
    // Storage blocked (private mode, a policy): the choice holds for this page only.
  }
  for (const m of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    const dark = t === "dark" || (t === "system" && (m.media || "").includes("dark"));
    m.content = dark ? CHROME.dark : CHROME.light;
  }
  // Safari 26 samples the top edge instead of theme-color: the edge strip (app/edge-tint.tsx) mounts afresh.
  window.dispatchEvent(new Event(THEME_EVENT));
}

export function ThemeSwitch() {
  // The server can't know the reader's choice: start on System and read it after mount (the page itself is
  // already in the right theme, from the head script).
  const [theme, setTheme] = useState<Theme>("system");
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const group = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const copy = useRef<HTMLSpanElement>(null);
  const change = useRef(0);
  useEffect(() => {
    const t = readTheme();
    setTheme(t);
    applyTheme(t);
  }, []);

  const pick = (t: Theme, focus = false) => {
    setTheme(t);
    applyTheme(t);
    if (focus) buttons.current[OPTIONS.findIndex((o) => o.id === t)]?.focus();
  };

  // A click: the page cross-fades and the pill glides (above). Every transition is set inline for the change and taken
  // off once it's done, so hover keeps its own and a change by keyboard or by the system doesn't move.
  const clickPick = (t: Theme) => {
    const sw = group.current;
    if (t === theme || !sw) return pick(t);
    const m = motionRoles();
    const reduce = reducedMotion();
    const colors = `${reduce ? m.themeFade : m.theme}ms ${reduce ? "ease" : m.easeTheme}`;
    const glide = reduce ? "0s" : `${m.theme}ms ${m.easeTheme}`;
    const n = ++change.current;
    const tinted = [sw, ...buttons.current, ...(copy.current ? [...copy.current.children] : [])].filter(Boolean) as HTMLElement[];
    tinted.forEach((el) => (el.style.transition = `color ${colors}, background-color ${colors}`));
    if (pill.current) pill.current.style.transition = `left ${glide}, background-color ${colors}, box-shadow ${colors}`;
    if (copy.current) copy.current.style.transition = `clip-path ${glide}`;
    const done = () => {
      if (change.current !== n) return;
      [...tinted, pill.current, copy.current].forEach((el) => el && (el.style.transition = ""));
    };
    if (typeof document.startViewTransition !== "function") {
      pick(t);
      setTimeout(done, (reduce ? m.themeFade : m.theme) + 50);
      return;
    }
    sw.style.viewTransitionName = "theme-switch";
    const vt = document.startViewTransition(() => flushSync(() => pick(t)));
    vt.finished.finally(() => {
      if (change.current === n) sw.style.viewTransitionName = "";
      setTimeout(done, 50);
    });
  };

  // A radio group: Tab reaches the chosen option, the arrow keys (and Home and End) move and choose.
  const onKeyDown = (e: React.KeyboardEvent) => {
    const i = OPTIONS.findIndex((o) => o.id === theme);
    const next =
      e.key === "ArrowRight" || e.key === "ArrowDown" ? (i + 1) % OPTIONS.length
      : e.key === "ArrowLeft" || e.key === "ArrowUp" ? (i - 1 + OPTIONS.length) % OPTIONS.length
      : e.key === "Home" ? 0
      : e.key === "End" ? OPTIONS.length - 1
      : -1;
    if (next < 0) return;
    e.preventDefault();
    pick(OPTIONS[next].id, true);
  };

  // Sized to the lockup (Crossed 17px, the wordmark 16.5px): 12px icons (--switch-icon), about the wordmark's cap
  // height, with 4px around them (--switch-pad) in each segment, on a 2px faint track (--switch-track), 24px in all. No stroke on the track: the inset ground, like the front box. The
  // chosen segment is raised like the open note (seg-on, the card's faint edge, a soft shadow; in dark a lighter
  // gray, no edge or shadow). On tablet the switch is exactly the pill's height
  // (--pill-h, the picker's and the notes'; 34.3px with a mouse, 44 on touch) and each segment is that less the track
  // (--switch-seg), a circle; on a phone (Dec 11) it's 40px (--switch-h-phone) the same way, mouse or touch;
  // from 1280 on touch each segment is 28px; each hit area also reaches 10px above and below (::before).
  return (
    <div ref={group} role="radiogroup" aria-label="Theme" onKeyDown={onKeyDown} className="relative isolate flex flex-none items-center gap-(--switch-gap) rounded-full bg-inset p-(--switch-track) md:max-xl:h-(--pill-h) max-md:h-(--switch-h-phone)">
      {/* The chosen pill: raised like the open note (seg-on, the card's faint edge, a soft shadow; on tablet its own ring,
          shadow-seg-tab; in dark a lighter gray), over the real icons and under the copy. */}
      <span
        ref={pill}
        aria-hidden
        className="pointer-events-none absolute z-1 h-(--switch-seg) w-[calc(var(--switch-seg)+var(--switch-widen))] rounded-full bg-seg-on shadow-seg md:max-xl:shadow-seg-tab"
        style={{ left: segLeft(AT), top: SEG_TOP }}
      />
      {OPTIONS.map((o, i) => {
        const on = o.id === theme;
        return (
          <button
            key={o.id}
            ref={(el) => {
              buttons.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={o.label}
            tabIndex={on ? 0 : -1}
            onClick={() => clickPick(o.id)}
            className={`relative grid h-(--switch-seg) w-[calc(var(--switch-seg)+var(--switch-widen))] place-items-center rounded-full cursor-pointer text-muted transition-colors duration-150 hover:text-ink motion-reduce:transition-none before:absolute before:inset-x-0 before:-inset-y-2.5 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus`}
          >
            {/* desktop_windows, light_mode or dark_mode, outlined, weight 600, at every width (Adi, Dec 11), at each width's
                --switch-icon (13.52px from 1280, 13.5 on tablet, 15 on a phone). */}
            <svg aria-hidden viewBox={MS_VIEWBOX} fill="currentColor" className="size-(--switch-icon)">
              <path d={SWITCH_PATHS[o.id]} />
            </svg>
          </button>
        );
      })}
      {/* The icons again, in ink, laid exactly over the real ones and clipped to the chosen pill: an icon turns ink where
          the pill is. */}
      <span
        ref={copy}
        aria-hidden
        className="pointer-events-none absolute inset-0 z-2 flex items-center gap-(--switch-gap) p-(--switch-track)"
        style={{ clipPath: clipTo(AT) }}
      >
        {OPTIONS.map((o) => (
          <span key={o.id} className={`${SEG} text-ink`}>
            <svg viewBox={MS_VIEWBOX} fill="currentColor" className="size-(--switch-icon)">
              <path d={SWITCH_PATHS[o.id]} />
            </svg>
          </span>
        ))}
      </span>
    </div>
  );
}
