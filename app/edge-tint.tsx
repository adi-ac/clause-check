"use client";
// The top edge's tint (Dec 18). Safari 26 on iOS no longer reads <meta name="theme-color">: it tints the status bar from
// what touches the top of the screen, a fixed or sticky element there, else the page's own ground, and it re-samples
// only when that element changes, not when its color does. The landing page's sticky glass header (.app-bar) has no
// ground of its own (its glass is a layer behind it), so Safari had nothing solid to sample there; and a kept theme that
// differs from the phone's own setting reached the status bar only through theme-color, which Safari 26 ignores.
// So every page has this strip: fixed at the top edge, full width, the page's ground (--color-page, which follows
// data-theme and, on System, the phone's setting), as tall as the safe area above the page (at least 1px), above
// everything, taking no taps. It's drawn in the page's own color where the page is already that color (the header's
// top, the phone header's padding), so it changes nothing on screen. It's mounted afresh (a new element) whenever the
// theme changes (the switch's event, or the phone's setting while on System) and when a page comes back from the
// back-forward cache, so Safari samples it again.

import { useEffect, useState } from "react";

/** Fired by the theme switch (theme-switch.tsx) after it sets or clears data-theme. */
export const THEME_EVENT = "clausecheck-theme";

export function EdgeTint() {
  const [n, setN] = useState(0);
  useEffect(() => {
    const bump = () => setN((x) => x + 1);
    const onShow = (e: PageTransitionEvent) => e.persisted && bump();
    const mq = matchMedia("(prefers-color-scheme: dark)");
    window.addEventListener(THEME_EVENT, bump);
    window.addEventListener("pageshow", onShow);
    mq.addEventListener("change", bump);
    return () => {
      window.removeEventListener(THEME_EVENT, bump);
      window.removeEventListener("pageshow", onShow);
      mq.removeEventListener("change", bump);
    };
  }, []);
  return <div key={n} aria-hidden data-edge-tint className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[max(1px,env(safe-area-inset-top,0px))] bg-page" />;
}
