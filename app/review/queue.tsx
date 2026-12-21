"use client";
// Queue, the review screen below 744 wide (review-screen.tsx picks it). Adi's redesign (Dec 11, branch mobile;
// docs/decisions/2026-12-11-mobile.md): three parts filling the visible height, and the page itself never scrolls:
// 1. the header (the lockup and the theme switch, on the page's ground);
// 2. one note, always open, filling the height between them: every rule in turn, in the review's order, starting
//    with the first on load and on a contract change; its heading and decision bar stay put and only what's between
//    them scrolls; a swipe left or right moves to the next or previous note;
// 3. the bottom bar: the full contract (a sheet from the bottom, as before), the contract picker, previous and next.
// From 744 up the screen is Margin instead.

import { useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  AppHeader, PHONE_SHELL, SAFE_BOTTOM,
  type Props, type Review,
} from "./shared.tsx";
import { ContractDocument } from "./contract-document.tsx";
import { FlagBox } from "./flag-box.tsx";
import { ContractPicker } from "./contract-picker.tsx";
import { BAR_PATHS, BALLOT_PATH, MS_VIEWBOX } from "./icons.ts";
import { NoteCarousel, type CarouselApi } from "./carousel.tsx";
import { useSheetMotion } from "./sheet-motion.ts";
import { entryName, HANDOFF_WORDS, HandoffContext, HandoffSheet } from "./handoff.tsx";

/** A round icon button in the bottom bar: 44px (--bar-h), white, with the theme switch's chosen segment's edge and
 *  shadow (shadow-seg; Adi's pick, Dec 11, /proto/phone): in light a 5% ring and a 4% shadow, in dark the 1px inward
 *  stroke of white at 0.1. Its 1px border is kept, transparent, so its size doesn't change. */
export const ICON_BTN =
  "grid size-(--bar-h) shrink-0 cursor-pointer place-items-center rounded-full border border-transparent bg-surface text-ink-2 shadow-seg transition-[background-color] duration-150 ease-out hover:text-ink active:bg-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-default disabled:text-line-2 disabled:active:bg-surface";

/** The contract sheet's close button (Adi's pick, Dec 11, /proto/phone7): the bar button at 40px (--sheet-close),
 *  its icon still 19px, its tap area still 44px (--bar-h) through a transparent ::before 2px around it. Its ground is
 *  sheet-close: white in light, and in dark lighter than the sheet (Adi's pick, Dec 11, /proto/phone11). */
export const CLOSE_BTN =
  "relative grid size-(--sheet-close) shrink-0 cursor-pointer place-items-center rounded-full border border-transparent bg-sheet-close text-ink-2 shadow-seg transition-[background-color] duration-150 ease-out before:absolute before:inset-[calc((var(--sheet-close)-var(--bar-h))/2)] before:rounded-full hover:text-ink active:bg-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

/** One half of the chevrons' pill: the bar button without its own ground, round or shadow (the pill has them).
 *  Pressed (Adi's pick, Dec 12, /proto/refine5; was the half filled with sunken as a half-pill, over the pill's
 *  stroke): a sunken circle behind the icon (::before, --chevron-press, the pill's height), fading out over
 *  --chevron-press-fade, none under Reduce motion; the disabled half shows none. The hover color is mouse-only
 *  (Tailwind's hover: is under @media (hover: hover)), so nothing sticks after a tap. */
export const CHEVRON_BTN =
  "relative grid size-(--bar-h) shrink-0 cursor-pointer place-items-center border border-transparent bg-transparent text-ink-2 hover:text-ink before:absolute before:top-1/2 before:left-1/2 before:size-(--chevron-press) before:-translate-x-1/2 before:-translate-y-1/2 before:rounded-full before:bg-sunken before:opacity-0 before:transition-opacity before:duration-(--chevron-press-fade) before:ease-out active:before:opacity-100 disabled:active:before:opacity-0 motion-reduce:before:transition-none [&>svg]:relative focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-default disabled:text-line-2";

export function BarIcon({ d, className = "" }: { d: string; className?: string }) {
  // Material Symbols Rounded, outlined, at weight 400 (Dec 11; 600 drew it heavier than the switch), 19px (--bar-icon), in the button's ink.
  return (
    <svg aria-hidden viewBox={MS_VIEWBOX} fill="currentColor" className={`size-(--bar-icon) ${className}`}>
      <path d={d} />
    </svg>
  );
}

/** The bar's contract button (Adi's picks, Dec 17, /proto/handoff7): its container, the chevron pill's look (one ground,
 *  shadow and stroke), is one --bar-h wide; once "Send to counsel" is chosen on a note it widens to two to hold the brief
 *  button (ballot, outlined, 400, like the description icon; Dec 17) that opens the email sheet (.bar-contract[data-open] in
 *  globals.css: over 260ms, the icon fading up from 0.9 60ms behind; back shorter; Reduce motion, the width jumps and the
 *  icon fades). It sits alone in the bar's left track, so the picker and the chevrons never move. */
function BarContract({ openContract }: { openContract: () => void }) {
  const handoff = useContext(HandoffContext);
  const sent = !!handoff?.sent;
  return (
    <div
      data-open={sent || undefined}
      className="bar-contract relative flex justify-self-start rounded-full bg-surface shadow-seg-outer after:pointer-events-none after:absolute after:inset-0 after:z-2 after:rounded-full after:shadow-[inset_0_0_0_1px_var(--color-seg-stroke)]"
    >
      <button type="button" aria-label="Full contract" onClick={openContract} className={`${CHEVRON_BTN} rounded-full`}>
        <BarIcon d={BAR_PATHS.contract} />
      </button>
      <button
        type="button"
        data-handoff-entry
        aria-label={handoff ? entryName(handoff) : HANDOFF_WORDS.pill}
        aria-haspopup="dialog"
        aria-expanded={handoff?.open}
        inert={!sent}
        onClick={() => handoff?.setOpen(true)}
        className={`${CHEVRON_BTN} bar-brief rounded-full`}
      >
        <BarIcon d={BALLOT_PATH} />
      </button>
    </div>
  );
}

/** On a review held by the caller (review-screen.tsx), so it carries over to Margin and back. */
export function Queue({ sample, samples, playbook, review }: Props & { review: Review }) {
  const { items, index, select } = review;
  // Always a note open (Dec 11): the first on load and on a contract change (the page reloads with the new contract).
  // Until the effect below has run, show the first.
  const at = index >= 0 ? index : 0;
  const r = items[at];
  useEffect(() => {
    if (index < 0) select(0);
  }, [index, select]);

  const [drawer, setDrawerState] = useState(false);
  const handoff = useContext(HandoffContext);
  const drawerBody = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLElement>(null);
  const scrim = useRef<HTMLDivElement>(null);
  const carousel = useRef<CarouselApi | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  // The sheet shows the contract as it is (no underlines) and doesn't scroll to the note's clause (Dec 11). It opens at
  // the top the first time; after that where the reader left it, for this contract, for the session (sessionStorage,
  // so a contract switch, which reloads the page, keeps each contract's place).
  const scrollKey = `clausecheck-sheet-scroll:${sample.id}`;
  useEffect(() => {
    const el = drawerBody.current;
    if (!el) return;
    try {
      el.scrollTop = Number(sessionStorage.getItem(scrollKey)) || 0;
    } catch {
      // Storage blocked: it opens at the top.
    }
    let frame = 0;
    const keep = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        try {
          sessionStorage.setItem(scrollKey, String(Math.round(el.scrollTop)));
        } catch {
          // Storage blocked: the place holds while the page is open (the sheet stays mounted).
        }
      });
    };
    el.addEventListener("scroll", keep, { passive: true });
    return () => {
      el.removeEventListener("scroll", keep);
      cancelAnimationFrame(frame);
    };
  }, [scrollKey]);

  // Focus goes into the drawer when it opens and back to what opened it when it closes.
  // From the moment a close starts, the aside itself is hidden and an inner layer paints its ground (below); once the
  // close has finished, everything is. The closed sheet is hidden (visibility: hidden) from the first render too: Safari 26
  // tints its bottom toolbar from a fixed element with a ground touching the screen's bottom edge, judging it by its
  // layout box, not where its transform has moved it, so the closed sheet (bottom-0, on excerpt) kept the toolbar in the
  // sheet's ground after the first close, and in the old theme's after a theme switch (Dec 13). Hidden, it isn't
  // sampled and the toolbar takes the page's ground; it's shown again in the same render as it opens. It stays mounted,
  // so the contract keeps its remembered place.
  const [sheetShown, setSheetShown] = useState(false);
  const setDrawer = (open: boolean | ((v: boolean) => boolean)) => {
    setDrawerState((v) => {
      const next = typeof open === "function" ? open(v) : open;
      if (next) setSheetShown(true);
      if (next && !v) opener.current = document.activeElement as HTMLElement | null;
      if (!next && v) requestAnimationFrame(() => opener.current?.focus?.());
      return next;
    });
  };
  useEffect(() => {
    if (drawer) closeBtn.current?.focus({ preventScroll: true });
  }, [drawer]);

  // A tap outside the open sheet closes it, as the scrim's did. On window, so a control that stops a click's
  // propagation keeps the sheet open; added after the click that opened the sheet has finished (React runs this
  // effect during that click, which would otherwise reach the listener and close the sheet at once).
  useEffect(() => {
    if (!drawer) return;
    function onClick(e: MouseEvent) {
      if (!sheet.current?.contains(e.target as Node)) setDrawer(false);
    }
    const id = setTimeout(() => window.addEventListener("click", onClick));
    return () => {
      clearTimeout(id);
      window.removeEventListener("click", onClick);
    };
  }, [drawer]);

  // Escape closes the sheet, as any dialog does. There are no other keyboard shortcuts (Adi, Dec 8).
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setDrawer(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // Previous and next stop at the ends (no wrap): the first note has no previous, the last no next.
  const can = useCallback((dir: 1 | -1) => at + dir >= 0 && at + dir < items.length, [at, items.length]);
  // A chevron runs the carousel's snap, as a swipe does (carousel.tsx).
  const go = useCallback((dir: 1 | -1) => carousel.current?.snap(dir), []);

  useSheetMotion(drawer, setDrawer, { sheet, scrim, body: drawerBody }, () => setSheetShown(false));

  if (!r) return <div className={PHONE_SHELL}><AppHeader sample={sample} samples={samples} layout="queue" /></div>;

  return (
    <div className={PHONE_SHELL}>
      {/* While the sheet is open everything behind it is inert: a tap there lands on the shell and closes the sheet. */}
      <div className="contents" inert={drawer || handoff?.open || undefined}>
      <AppHeader sample={sample} samples={samples} layout="queue" />
      <main className="flex min-h-0 flex-1 flex-col pt-(--note-gap-top) pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))]">
        {/* The notes, full-width cards on one track that the finger moves (carousel.tsx): each fills the height whatever
            it holds, and is keyed by rule, so a new note starts at its top. */}
        <NoteCarousel
          items={items}
          at={at}
          select={select}
          api={carousel}
          card={(item) => (
            <article
              aria-labelledby={`note-${item.ruleId}`}
              className="flex min-h-0 flex-1 touch-pan-y flex-col overflow-hidden rounded-card border border-card-edge bg-surface shadow-note [--color-line:var(--color-note-rule)]"
            >
              <FlagBox r={item} review={review} playbook={playbook} sample={sample} mode="card" />
            </article>
          )}
        />
        {/* Says which note is showing after a move: its title and where it is in the review. */}
        <p aria-live="polite" className="sr-only">{`${r.ruleTitle}, ${at + 1} of ${items.length}`}</p>
      </main>

      {/* The bottom bar: no ground, edge or shadow, on the page; every control 44px and fully round. */}
      {/* Above the note in the stacking order (its own stacking context, z-10), so the note's shadow passes under the
          buttons, not over them; the open drawer (z-30 and z-40, outside it) still covers it. */}
      <nav aria-label="Contract and rules" className={`relative z-10 grid flex-none grid-cols-[1fr_auto_1fr] items-center gap-2 pt-(--note-gap-bottom) pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] ${SAFE_BOTTOM}`}>
        {handoff?.barContract ? handoff.barContract(() => setDrawer(true)) : <BarContract openContract={() => setDrawer(true)} />}
        <ContractPicker sample={sample} samples={samples} place="bar" />
        {/* Previous and next share one pill (Adi's pick, Dec 11, /proto/phone5): the pill has the bar buttons' ground,
            round and shadow, and each half is its own 44px button. No divider. A pressed half shows a circle as tall as the
            pill (CHEVRON_BTN), which would cover shadow-seg's inward stroke (seg-stroke: white 10% in dark, none in light)
            if the pill drew it on its own ground; so the pill takes shadow-seg-outer (the ring and shadows) and ::after
            draws the stroke above the buttons (no taps). At rest it looks as before (Dec 12). */}
        <div className="relative flex justify-self-end rounded-full bg-surface shadow-seg-outer after:pointer-events-none after:absolute after:inset-0 after:z-2 after:rounded-full after:shadow-[inset_0_0_0_1px_var(--color-seg-stroke)]">
          <button type="button" aria-label="Previous rule" disabled={!can(-1)} onClick={() => go(-1)} className={`${CHEVRON_BTN} rounded-l-full`}>
            <BarIcon d={BAR_PATHS.prev} />
          </button>
          <button type="button" aria-label="Next rule" disabled={!can(1)} onClick={() => go(1)} className={`${CHEVRON_BTN} rounded-r-full`}>
            <BarIcon d={BAR_PATHS.next} />
          </button>
        </div>
      </nav>
      </div>

      {/* Full contract: a sheet from the bottom, on a spring (sheet-motion.ts; the Motion roles). The page behind it is
          dimmed by a shadow spread over the whole screen from a layer inside the sheet (scrim, its opacity following the
          sheet), not by a fixed scrim element: Safari 26 tints the status bar from
          a fixed element's background at the top of the screen, and kept the scrim's gray there after the sheet closed
          (Dec 11). With no such element the status bar stays the page's color, open or closed. A tap outside the sheet
          closes it (the page behind is inert meanwhile, so the tap lands on the shell). Its top corners are the note's
          (rounded-card, 24px; Adi, Dec 11). It doesn't clip what's inside (no overflow: hidden): in desktop browsers a
          backdrop blur under an ancestor's rounded overflow clip lost its mask and showed a hard edge (Dec 12), so the
          glass header and the bottom fade are layers over the scroller with their own corners, and nothing needs clipping.
          Its top is the note's (Adi, Dec 12; was the safe area plus 40px): the safe area, the header (--header-pad-top and
          --header-h, as AppHeader) and the gap to the note (--note-gap-top, as <main>), from the same roles; its bottom
          is the screen's, so it holds at any height, with Safari's toolbar shown or hidden. */}
      <aside
        ref={sheet}
        aria-label="Full contract"
        role="dialog"
        aria-modal={drawer || undefined}
        inert={!drawer}
        className={`fixed z-40 flex flex-col bg-excerpt [--color-hairline:var(--color-note-rule)] [--title-size:var(--sheet-title-size)] [--doc-parties-gap:var(--sheet-parties-gap)] [--parties-size:var(--sheet-parties-size)] [--parties-leading:var(--sheet-parties-leading)] inset-x-0 bottom-0 top-[calc(env(safe-area-inset-top,0px)+var(--header-pad-top)+var(--header-h)+var(--note-gap-top))] rounded-t-card shadow-[var(--shadow-sheet)] ${
          drawer ? "" : "pointer-events-none translate-y-[calc(100%+64px)] motion-reduce:translate-y-0"
        } ${drawer ? "" : sheetShown ? "invisible [&>*]:visible" : "invisible"}`}
      >
        {/* Everything the sheet shows, in one layer of the aside's own box and layout: while the sheet closes this is
            the visible element (the aside itself is hidden), and under Reduce motion the close fades it as one group,
            as the aside's own fade did (WebKit doesn't carry a hidden element's animated opacity to what's visible in
            it, and a hidden element's static opacity hides it all). */}
        <div className="absolute inset-0 flex flex-col">
        {/* The sheet's ground and shadow while it closes (Dec 13). Safari re-tints its bottom toolbar only when the fixed
            element on the edge changes: the closed sheet's hiding at the end of its 0.5s spring left the toolbar in the
            sheet's ground for about 0.75s on Adi's iPhone. So the moment a close starts (the button, a tap outside,
            Escape, a drag let go), the aside itself goes visibility: hidden, its own ground and shadow with it, and its
            children are visible again ([&>*]:visible); this layer, the same shape, ground and shadow, takes over the
            painting, under the contract (z -10 in the sheet's own stacking context) and the scrim, so the close looks as
            before. Open, it's hidden and the aside paints as it always has (the toolbar takes the sheet's ground). */}
        <div aria-hidden className={`pointer-events-none absolute inset-0 -z-10 rounded-t-card bg-excerpt shadow-[var(--shadow-sheet)] ${!drawer && sheetShown ? "" : "invisible"}`} />
        {/* The scrim: a layer of the sheet's own shape whose shadow, spread 100vmax, dims the page; its opacity follows
            the sheet's place (sheet-motion.ts). */}
        <div
          ref={scrim}
          aria-hidden
          className={`pointer-events-none absolute inset-0 rounded-t-card shadow-[0_0_0_100vmax_var(--color-scrim)] ${drawer ? "opacity-100" : "opacity-0"}`}
        />
        {/* The scroller starts under the handle's strip (0.75rem), as before, where the sheet's corner curve is 3px in and
            the contract's text 16px in, so nothing it shows reaches outside the corners and it needs no clip of its own;
            its first 3.5rem (the header's bar) is padding, so the contract starts where it did when the header was
            sticky inside it. It ends with the
            bottom fade's room (--sheet-fade plus the safe area; was max(20px, the safe area)), so the contract's last
            line scrolls clear of it, and shows no scrollbar (Adi, Dec 12); scrolling, momentum and the remembered place
            are unchanged. */}
        <div ref={drawerBody} className="mt-3 min-h-0 flex-1 overflow-y-auto overscroll-contain pt-14 pb-[calc(var(--sheet-fade)+env(safe-area-inset-bottom,0px))] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {/* The contract exactly as Margin draws it (contract-document.tsx): title, parties line, then the clauses with
              their § numbers and headings, section headings for runs, hairlines and spacing roles; no open rule, so no
              underlines. The sheet's own: the side padding (16px; Margin's column sits in its grid), and its ground, the
              note's contract box's (excerpt), with its hairline in note-rule, the phone note's dividers' color (Adi's pick, Dec 14; sheet-hairline before, /proto/phone8), and the
              title's size (--sheet-title-size, 30px; /proto/phone9), where the title starts under the header (--sheet-body-top,
              32px, the brief's sheet's role too, Dec 17), its gap to the parties line (--sheet-parties-gap,
              11px; /proto/phone10 and phone13) and the parties line's size and leading (--sheet-parties-size 15px, --sheet-parties-leading
              1.9; /proto/phone12). */}
          <div className="px-4 pb-5 [--doc-page-top:var(--sheet-body-top)]">
            <ContractDocument sample={sample} />
          </div>
        </div>
        {/* The sheet's header (Dec 11): the handle, then only a close button like the bottom bar's, on a glass bar like the
            header's on tablet and desktop (.app-bar, on the contract's ground), so the words scrolling under it fade
            away. A layer over the scroller (Dec 12; was sticky inside it) with the sheet's own top corners; its glass is
            solid over the handle's strip (--app-bar-solid) and fades below the bar as before. It takes no taps or
            swipes but the close button's, so a swipe that starts on it scrolls the contract. */}
        <div className="app-bar pointer-events-none absolute inset-x-0 top-0 z-10 rounded-t-card [--app-bar-solid:0.75rem] [--color-page:var(--color-excerpt)]">
          <div aria-hidden className="mx-auto mt-2 h-1 w-9 rounded-full bg-line-2" />
          <div className="flex h-14 items-center justify-end px-3">
            <button ref={closeBtn} type="button" aria-label="Close the contract" onClick={() => setDrawer(false)} className={`${CLOSE_BTN} pointer-events-auto`}>
              <BarIcon d={BAR_PATHS.close} />
            </button>
          </div>
        </div>
        {/* The bottom edge's fade, the glass header mirrored (.sheet-fade; Adi's pick, Dec 12, /proto/refine3). */}
        <div aria-hidden className="sheet-fade" />
        </div>
      </aside>
      {/* The handoff to counsel, as a sheet like this one (handoff.tsx), opened from the header's pill. */}
      <HandoffSheet />
    </div>
  );
}
