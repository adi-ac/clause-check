"use client";
// The page transition from a landing card to the review, through the loading screen, and back (Adi's picks, Dec 20,
// from /proto/loading, deleted; docs/decisions/2026-12-20-loading.md). Mounted once in the root layout, beside the page
// ([data-page-root]), so it lasts across the route change. A, ChartReader's handoff (chart-reader-private,
// src/components/app/Questions.tsx), at every width:
// - A landing card's click (a plain click on [data-opens-review] at /): the page fades out over --motion-page-out on
//   --ease-fade; the loading screen (loading-screen.tsx) comes in over --motion-page-in, its loader starting on its
//   first frame as it does, and the review loads under it. The screen shows for --motion-loading-hold rounded up to a
//   whole number of the loader's cycles (--motion-loading-cycle; 5400ms), read from the loader's own clock, so it starts
//   to leave as the loader is back where it began (and never before the review is there); it fades out over
//   --motion-page-out, the page's ground between, and the review fades in over --motion-page-in. Focus goes to the
//   screen while it shows and to the review's header after, with no ring.
// - The way back, from the review's lockup (a link to /) or the browser's back: the review fades out and the landing
//   page fades in (from 768 it scrolls in its own scroller, [data-landing-scroll]; on phones the document).
//   - The lockup returns to the very top, the header and illustration in view, and focus goes to the landing's main,
//     with no ring, never to a card (Adi, Dec 21).
//   - The browser's back returns to the card: scrolled so the card that was clicked is where it was, focus back on the
//     card (with its ring) only if it was opened from the keyboard, else on the landing's main with no ring (Dec 20).
//   The browser's back is caught before Next's router sees it (a capturing popstate listener on window), so the review
//   can fade first; the router then catches up.
// - A direct /review?run= link, a reload, the contract lists inside the review and /run's links open the review as
//   before: only the landing's cards and the review's lockup are caught.
// - A second click while one runs does nothing (it doesn't navigate either).
// - Reduce motion: --motion-page-fade (150ms) fades, the loader's own rule, and nothing waits on a cycle (the screen
//   shows --motion-loading-hold).

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { motionRoles, reducedMotion } from "../review/motion.ts";
import { LoadingScreen } from "./loading-screen.tsx";

const root = () => document.querySelector<HTMLElement>("[data-page-root]");
const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
/** Polls once a frame until `ready()`. */
async function until(ready: () => boolean) {
  while (!ready()) await frame();
}
/** Fades `el` between two opacities, holding the end. */
async function fade(el: HTMLElement | null, from: number, to: number, duration: number, easing: string) {
  if (!el) return;
  const a = el.animate([{ opacity: from }, { opacity: to }], { duration, easing, fill: "forwards" });
  await a.finished.catch(() => undefined);
  el.style.opacity = String(to);
  a.cancel();
}

/** The landing page's scroller from 768 (app/page.tsx, Dec 21), or null where the document scrolls (phones). */
function landingScroller() {
  const el = root()?.querySelector<HTMLElement>("[data-landing-scroll]");
  if (!el) return null;
  const o = getComputedStyle(el).overflowY;
  return o === "auto" || o === "scroll" ? el : null;
}

type Screen = { company: string; start: number; shown: number };

export function PageTransition() {
  const router = useRouter();
  const pathname = usePathname();
  const path = useRef(pathname);
  path.current = pathname;
  const busy = useRef(false);
  // The card that was clicked, and where it was on screen, for the way back.
  // `keyboard`: opened with Enter or Space (a click whose detail is 0), not a mouse or a tap.
  const card = useRef<{ href: string; y: number; keyboard: boolean } | null>(null);
  const [screen, setScreen] = useState<Screen | null>(null);
  const screenEl = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // A landing card: landing → loading screen → review.
    const open = async (a: HTMLAnchorElement, keyboard: boolean) => {
      busy.current = true;
      const m = motionRoles();
      const reduce = reducedMotion();
      const out = reduce ? m.pageFade : m.pageOut;
      const inn = reduce ? m.pageFade : m.pageIn;
      const ease = reduce ? "ease" : m.easeFade;
      const href = a.getAttribute("href")!;
      card.current = { href, y: (a.closest("li") ?? a).getBoundingClientRect().top, keyboard };
      const page = root();
      if (page) page.inert = true;
      router.prefetch(href);
      await fade(page, 1, 0, out, ease);
      // The screen mounts as it starts to arrive, so its loader starts on its first frame then.
      const shown = reduce ? m.loadingHold : Math.ceil(m.loadingHold / m.loadingCycle) * m.loadingCycle;
      const start = performance.now();
      flushSync(() => setScreen({ company: a.dataset.company ?? "", start, shown }));
      screenEl.current?.focus({ preventScroll: true });
      router.push(href, { scroll: false });
      await fade(screenEl.current, 0, 1, inn, ease);
      // It leaves once the review is there and the loader is back on its first frame (a whole number of cycles).
      await until(() => location.pathname === "/review" && !!root()?.querySelector("header"));
      const loader = screenEl.current?.querySelector("[data-loader]")?.getAnimations({ subtree: true })[0];
      if (reduce || !loader) {
        await new Promise((r) => setTimeout(r, Math.max(0, start + shown - performance.now())));
      } else {
        const now = Number(loader.currentTime ?? 0);
        const target = Math.max(shown, Math.ceil(now / m.loadingCycle) * m.loadingCycle);
        await until(() => Number(loader.currentTime ?? 0) >= target - 1);
      }
      await fade(screenEl.current, 1, 0, out, ease);
      flushSync(() => setScreen(null));
      await fade(page, 0, 1, inn, ease);
      if (page) {
        page.style.opacity = "";
        page.inert = false;
      }
      const header = root()?.querySelector<HTMLElement>("header");
      if (header) {
        header.tabIndex = -1;
        header.dataset.focusQuiet = "";
        header.focus({ preventScroll: true });
      }
      busy.current = false;
    };

    // The way back: review → landing; the lockup to the top, the browser's back to the clicked card.
    const home = async (how: "push" | "pop") => {
      busy.current = true;
      const m = motionRoles();
      const reduce = reducedMotion();
      const ease = reduce ? "ease" : m.easeFade;
      const page = root();
      if (page) page.inert = true;
      await fade(page, 1, 0, reduce ? m.pageFade : m.pageOut, ease);
      if (how === "push") router.push("/", { scroll: false });
      else router.replace("/", { scroll: false });
      await until(() => location.pathname === "/" && !!root()?.querySelector("[data-opens-review]"));
      const was = card.current;
      const link = was ? [...document.querySelectorAll<HTMLAnchorElement>(`[data-page-root] a[data-opens-review][href="${was.href}"]`)].find((x) => x.offsetParent) : undefined;
      // The lockup (a push) goes to the very top, the header and illustration in view (Adi, Dec 21); the browser's back
      // (a pop) puts the clicked card where it was, as back does everywhere. From 768 the landing page scrolls in its own
      // area (data-landing-scroll, Dec 21); below, the document scrolls.
      const toCard = how === "pop" && !!was && !!link;
      const pane = landingScroller();
      const scrollY = pane ? pane.scrollTop : window.scrollY;
      const top = toCard ? scrollY + (link.closest("li") ?? link).getBoundingClientRect().top - was.y : 0;
      if (pane) pane.scrollTop = top;
      else window.scrollTo({ top, behavior: "instant" });
      await fade(page, 0, 1, reduce ? m.pageFade : m.pageIn, ease);
      if (page) {
        page.style.opacity = "";
        page.inert = false;
      }
      // Focus: after the browser's back, back on the card, with its ring, only for a keyboard user (their place); after a
      // mouse or a tap, and always after the lockup (the page is at its top, so focus starts there too), on the
      // landing's main with no ring (Safari draws a ring on a link focused from script), so nothing shows focused and
      // the next Tab starts in the page.
      if (toCard && was?.keyboard && link) link.focus({ preventScroll: true });
      else {
        const main = root()?.querySelector<HTMLElement>("main");
        if (main) {
          main.tabIndex = -1;
          main.dataset.focusQuiet = "";
          main.focus({ preventScroll: true });
        } else (document.activeElement as HTMLElement | null)?.blur();
      }
      busy.current = false;
    };

    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a) return;
      const card = location.pathname === "/" && a.matches("[data-opens-review]");
      const lockup = location.pathname === "/review" && a.getAttribute("href") === "/";
      if (!card && !lockup) return;
      e.preventDefault();
      if (busy.current) return;
      if (card) open(a, e.detail === 0);
      else home("push");
    };
    // Caught before Next's router (capturing, on window), so the review can leave first.
    const onPop = (e: PopStateEvent) => {
      if (busy.current || !path.current.startsWith("/review") || location.pathname !== "/") return;
      e.stopImmediatePropagation();
      home("pop");
    };
    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPop, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPop, true);
    };
  }, [router]);

  if (!screen) return null;
  return <LoadingScreen ref={screenEl} company={screen.company} start={screen.start} shown={screen.shown} className="fixed inset-0 z-50 opacity-0" />;
}
