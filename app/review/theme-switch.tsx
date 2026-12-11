"use client";
// The header's theme switch (Dec 9; docs/decisions/2026-12-09-dark-theme.md): System, Light and Dark as a radio
// group of three icon pills. System is the default and follows prefers-color-scheme live (the CSS does that on its
// own); Light or Dark is an override, kept in localStorage and set on <html> as data-theme; picking System clears
// it. The script in app/layout.tsx applies a kept override before first paint, so there's no flash.

import { useEffect, useRef, useState } from "react";
import { MS_VIEWBOX, SWITCH_PATHS, SWITCH_PATHS_400 } from "./icons.ts";

export type Theme = "system" | "light" | "dark";
export const THEME_KEY = "clausecheck-theme";
// The header's background in each theme (--color-page), for the browser chrome (<meta name="theme-color">).
const CHROME = { light: "#ffffff", dark: "#000000" };

// Each option's icon is SWITCH_PATHS[id] (icons.ts): Material Symbols Rounded, outlined, at weight 600 from 768 up, and
// SWITCH_PATHS_400[id], weight 400, on a phone (Dec 11).
const OPTIONS: { id: Theme; label: string }[] = [
  { id: "system", label: "System theme" },
  { id: "light", label: "Light theme" },
  { id: "dark", label: "Dark theme" },
];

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
}

export function ThemeSwitch() {
  // The server can't know the reader's choice: start on System and read it after mount (the page itself is
  // already in the right theme, from the head script).
  const [theme, setTheme] = useState<Theme>("system");
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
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
    <div role="radiogroup" aria-label="Theme" onKeyDown={onKeyDown} className="flex flex-none items-center gap-(--switch-gap) rounded-full bg-inset p-(--switch-track) md:max-xl:h-(--pill-h) max-md:h-(--switch-h-phone)">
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
            onClick={() => pick(o.id)}
            className={`group/tip relative grid cursor-pointer h-(--switch-seg) w-[calc(var(--switch-seg)+var(--switch-widen))] place-items-center rounded-full transition-[color,background-color,box-shadow] duration-150 motion-reduce:transition-none before:absolute before:inset-x-0 before:-inset-y-2.5 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus ${
              on ? "bg-seg-on text-ink shadow-seg md:max-xl:shadow-seg-tab" : "text-muted hover:text-ink"
            }`}
          >
            {/* desktop_windows, light_mode or dark_mode, outlined (Adi, Dec 11), at each width's --switch-icon: weight 600
                from 768 up (13.52px from 1280, 13.5 on tablet), weight 400 on a phone (15px), below. */}
            <svg aria-hidden viewBox={MS_VIEWBOX} fill="currentColor" className="size-(--switch-icon) max-md:hidden">
              <path d={SWITCH_PATHS[o.id]} />
            </svg>
            {/* On a phone, weight 400 (Adi's pick, Dec 11, /proto/phone4). */}
            <svg aria-hidden viewBox={MS_VIEWBOX} fill="currentColor" className="size-(--switch-icon) md:hidden">
              <path d={SWITCH_PATHS_400[o.id]} />
            </svg>
            {/* The tooltip: the option's name, after a short pause on hover or at once on keyboard focus; none on touch. */}
            <span
              aria-hidden
              className="type-small pointer-events-none absolute top-full right-0 z-50 mt-2 whitespace-nowrap rounded-md bg-decided-bg px-2 py-1 text-decided-fg opacity-0 transition-opacity duration-100 pointer-fine:group-hover/tip:opacity-100 pointer-fine:group-hover/tip:delay-500 group-focus-visible/tip:opacity-100 motion-reduce:transition-none"
            >
              {o.label.replace(" theme", "")}
            </span>
          </button>
        );
      })}
    </div>
  );
}
