"use client";
// The header's contract picker (Adi, Dec 10, branch `button`), where there's no sidebar (below 1280): right of the
// header, left of the theme switch. Collapsed it's a note pill (white, the card edge, the pill's corners, padding and
// height) with a leading description icon, sized like a note's state icon and in its own blue (picker-icon), and a
// trailing chevron, and shows the
// company alone, hugging it (Adi, Dec 21: the pill is its own company's width, so it changes width with the contract;
// the header's right group ends on the switch, so only the pill's left edge moves; it was as wide as the longest
// company until then, which the phone's bar keeps). Open, a listbox styled like an
// open note (its corners, 1px edge and shadow), under the "Contracts" overline (Dec 13, as on phones): each contract's
// company with its title under it at the menu's padding, the chosen one's company in 570 (font-menu-chosen since Dec 13; 600 from Dec 10; a check marked it before). A button with aria-haspopup="listbox" and aria-expanded; in
// the list, the arrow keys, Home and End move, Enter or Space chooses, Escape, Tab or a click outside close it, and
// focus goes back to the button. Choosing a contract loads it as the sidebar does: at the top, every note collapsed.
// On a phone (Dec 11, branch mobile) it's in the bottom bar instead (place="bar"): 44px tall (--bar-h), no leading
// icon, a trailing unfold_more when closed and unfold_less when open (Material Symbols Rounded, outlined, weight 400
// since Dec 12, at the state icons' size); its menu's highlighted row is menu-active-tab, as on tablet (Dec 12; was
// sunken, the same value in light), and its menu opens upward, as wide as the note with its bottom on the note's (since Dec 11).
// `preview` (prototypes only; production never passes it): the menu is open from the first render and stays open, takes
// no focus, closes on nothing, and its rows don't load a contract, so a /proto page can show the real menu as a preview.

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { CONTRACTS_HEADING, Chevron, SHORT, listedBeyondTablet, type Props } from "./shared.tsx";
import { BAR_PATHS, MS_VIEWBOX, PICKER_PATHS } from "./icons.ts";
import { motionRoles, reducedMotion } from "./motion.ts";

/** A contract menu's way in or out (Adi's pick, Dec 14, from /proto/motion2: "From trigger"; the Motion roles): it grows
 *  from the trigger, its transform origin at the trigger's centre on the menu's side nearest it (the bottom on a phone,
 *  where the menu is above the bar; the top on tablet, under the header's pill), from --motion-menu-scale-in and
 *  opacity 0 over --motion-menu-in on --ease-menu-in; it leaves over --motion-menu-out on --ease-menu-out to
 *  --motion-menu-scale-out, still in its frame, holding its last frame until it unmounts. Reduce motion: a fade alone. */
function menuMotion(el: HTMLElement, trigger: HTMLElement | null, bar: boolean, entering: boolean) {
  const m = motionRoles();
  const fill: FillMode = entering ? "none" : "forwards";
  if (reducedMotion()) {
    return el.animate([{ opacity: entering ? 0 : 1 }, { opacity: entering ? 1 : 0 }], { duration: entering ? m.menuFadeIn : m.menuFadeOut, easing: "ease-out", fill });
  }
  const t = trigger?.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  el.style.transformOrigin = `${Math.round(t ? t.left + t.width / 2 - r.left : r.width / 2)}px ${bar ? "100%" : "0"}`;
  return entering
    ? el.animate([{ opacity: 0, transform: `scale(${m.menuScaleIn})` }, { opacity: 1, transform: "none" }], { duration: m.menuIn, easing: m.easeMenuIn, fill })
    : el.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: `scale(${m.menuScaleOut})` }], { duration: m.menuOut, easing: m.easeMenuOut, fill });
}

function go(id: string) {
  const url = new URL(location.href);
  url.searchParams.set("run", id);
  location.href = url.toString();
}

export function ContractPicker({ sample, samples: all, className = "", place = "header", preview = false }: Pick<Props, "sample" | "samples"> & { className?: string; place?: "header" | "bar"; preview?: boolean }) {
  const bar = place === "bar";
  // On a phone (the bar) the tablet-only samples aren't listed, but for the open one (Dec 20); on tablet (the header)
  // every sample is. The keyboard's order, and on a phone the pill's width (the longest company), follow what's listed.
  const samples = bar ? listedBeyondTablet(all, sample.id) : all;
  const [open, setOpen] = useState(preview);
  // A check run from the app (/run) isn't in the list (Dec 18): no row is chosen, and the pill names the check itself.
  const chosen = samples.findIndex((s) => s.id === sample.id);
  const [active, setActive] = useState(Math.max(0, chosen));
  const named = chosen >= 0 ? samples : [...samples, sample];
  const shownAt = chosen >= 0 ? chosen : named.length - 1;
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  // The menu's frame (the overline and the list), which moves.
  const menu = useRef<HTMLElement | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const id = useId();
  const name = (s: { id: string; label: string }) => SHORT[s.id] ?? s.label;

  // The menu moves (menuMotion above), on a phone and on tablet: it stays mounted while it leaves, so it can go the way
  // it came, inside its frame.
  const [mounted, setMounted] = useState(false);
  useLayoutEffect(() => {
    if (open) {
      setMounted(true);
      return;
    }
    const el = menu.current;
    if (!el || !mounted) {
      setMounted(false);
      return;
    }
    const a = menuMotion(el, button.current, bar, false);
    a.onfinish = () => setMounted(false);
    return () => a.cancel();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useLayoutEffect(() => {
    const el = menu.current;
    if (!open || !mounted || !el || preview) return;
    menuMotion(el, button.current, bar, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mounted]);

  const close = (focus: boolean) => {
    if (preview) return;
    setOpen(false);
    if (focus) button.current?.focus();
  };

  // Open: the chosen contract is active and the list takes focus; a pointer press outside closes it.
  useEffect(() => {
    if (!open || preview) return;
    setActive(Math.max(0, chosen));
    list.current?.focus();
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) close(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open, chosen]);

  const onListKey = (e: React.KeyboardEvent) => {
    if (preview) return;
    const last = samples.length - 1;
    if (e.key === "ArrowDown") setActive((a) => Math.min(last, a + 1));
    else if (e.key === "ArrowUp") setActive((a) => Math.max(0, a - 1));
    else if (e.key === "Home") setActive(0);
    else if (e.key === "End") setActive(last);
    else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (active === chosen) close(true);
      else go(samples[active].id);
      return;
    } else if (e.key === "Escape") close(true);
    else if (e.key === "Tab") close(false);
    else return;
    if (e.key !== "Tab") e.preventDefault();
  };

  // The listbox, inside the menu's frame and named by its overline (on tablet too since Dec 13).
  const listbox = (labelledBy: string) => (
    <ul
      ref={list}
      id={`${id}-list`}
      role="listbox"
      tabIndex={-1}
      aria-labelledby={labelledBy}
      aria-activedescendant={`${id}-${active}`}
      onKeyDown={onListKey}
      // 8px under the overline (the sidebar's gap from its heading to its list). On a phone the keyboard's focus ring
      // goes round the whole menu (the frame draws it when the list has keyboard focus).
      className={`mt-2 outline-none ${bar ? "focus-visible:outline-none!" : ""}`}
    >
      {samples.map((s, i) => (
        <li
          key={s.id}
          id={`${id}-${i}`}
          role="option"
          aria-selected={i === chosen}
          onPointerEnter={() => setActive(i)}
          onClick={() => (preview ? undefined : i === chosen ? close(true) : go(s.id))}
          className={`block cursor-pointer py-2 ${bar ? "rounded-(--menu-bar-row-radius) first:rounded-t-(--menu-bar-row-radius-start) last:rounded-b-(--menu-bar-row-radius-end) px-(--menu-bar-row-x)" : "rounded-[10px] px-2.5"} ${i === active ? "bg-menu-active-tab" : ""}`}
        >
          {/* No check (Adi, Dec 10): the chosen contract's company is in --font-weight-menu-chosen (570, Adi's pick,
              Dec 13; was 600), in both menus; the others in the pill's 500. Their colors are menu-company and
              menu-company-other (Adi's picks, Dec 14, /proto/menu-titles; were ink). */}
          <span className={`block ${i === chosen ? "font-menu-chosen text-menu-company" : "font-medium text-menu-company-other"}`}>{name(s)}</span>
          <span className="mt-(--side-title-gap) block text-(length:--side-title-size) leading-(--side-title-leading) text-muted">{s.title}</span>
        </li>
      ))}
    </ul>
  );

  return (
    <div ref={root} data-picker-preview={preview || undefined} className={`relative min-w-0 ${className}`}>
      <button
        ref={button}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        onClick={() => !preview && setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className={`flex max-w-full cursor-pointer items-center rounded-full border bg-surface text-left transition-[border-color,background-color] duration-150 ease-out active:bg-sunken ${
          bar
            ? // On a phone, the bar's buttons' edge (Adi's pick, Dec 11): the switch's chosen segment's (shadow-seg).
              "h-(--bar-h) border-transparent pl-4 pr-3 shadow-seg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            : "h-(--pill-h) max-md:h-(--pill-h-fine) border-card-edge pl-(--picker-pad-left) pr-(--picker-pad-right) hover:border-line-2 relative max-md:pointer-coarse:before:absolute max-md:pointer-coarse:before:inset-x-0 max-md:pointer-coarse:before:-inset-y-[5px]"
        }`}
      >
        {/* In its own blue (picker-icon, Dec 10). Not on phones (under 744): with the lockup and the switch the header
            would be 27px wider than a 390 screen. Never in the phone's bottom bar, where a button of its own opens the
            full contract with it. */}
        {!bar && (
          <svg aria-hidden viewBox={MS_VIEWBOX} fill="currentColor" className="mr-(--picker-icon-gap) size-(--state-icon) shrink-0 text-picker-icon max-md:hidden">
            <path d={PICKER_PATHS.contract} />
          </svg>
        )}
        <span className="sr-only">Contract: </span>
        {/* On tablet (the header) the chosen company alone, so the pill hugs it (Adi, Dec 21). In the phone's bar, as wide
            as the longest company: every name in one grid cell, all but the chosen one invisible. */}
        {/* On a narrow phone (under about 382 wide) the name gives way, with an ellipsis, before the header overflows. */}
        <span className="grid min-w-0 font-medium text-ink">
          {(bar ? named : [named[shownAt]]).map((s) => (
            <span key={s.id} aria-hidden={s !== named[shownAt] || undefined} className={`col-start-1 row-start-1 truncate ${s === named[shownAt] ? "" : "invisible"}`}>
              {name(s)}
            </span>
          ))}
        </span>
        {bar ? (
          <svg aria-hidden viewBox={MS_VIEWBOX} fill="currentColor" className="ml-(--picker-bar-icon-gap) size-(--state-icon) shrink-0 text-chevron">
            <path d={open ? BAR_PATHS.collapse : BAR_PATHS.expand} />
          </svg>
        ) : (
          <span className="ml-(--picker-chevron-gap) flex shrink-0"><Chevron key={String(open)} up={open} /></span>
        )}
      </button>
      {(open || mounted) &&
        (bar ? (
          // On a phone (Adi's picks, Dec 11, /proto/phone3 and phone4): as wide as the note, at its side margins, its
          // bottom on the note's bottom just above the bar, its top corners 16px (rounded-t-menu-bar-top, Adi's pick, Dec 14;
          // were 24) and its bottom corners the note's (rounded-b-card, 24px), its rows
          // --menu-bar-gap inside its edge. Over the rows, an overline (Dec 13): the sidebar's "Contracts" heading (its
          // role and ink, type-eyebrow in faint), 16px in like the rows' text (--menu-bar-row-x inside the menu's
          // padding), 8px under the menu's padding (a row's own top padding, so it starts where a first row's text
          // would) and 8px above the first row (the sidebar's gap from its heading to its list). It names the listbox
          // (aria-labelledby); it isn't an option.
          <div
            ref={(el) => {
              menu.current = el;
            }}
            data-picker-menu="bar"
            className={`fixed z-40 left-[max(0.75rem,env(safe-area-inset-left,0px))] right-[max(0.75rem,env(safe-area-inset-right,0px))] bottom-[calc(var(--bar-h)+max(0.75rem,env(safe-area-inset-bottom,0px))+var(--note-gap-bottom))] rounded-t-menu-bar-top rounded-b-card border-(length:--menu-bar-edge) border-card-edge bg-surface p-(--menu-bar-gap) shadow-card has-[[role=listbox]:focus-visible]:outline-2 has-[[role=listbox]:focus-visible]:outline-offset-2 has-[[role=listbox]:focus-visible]:outline-focus ${open ? "" : "pointer-events-none"}`}
          >
            <div id={`${id}-heading`} className="px-(--menu-bar-row-x) pt-2 type-eyebrow text-faint">
              {CONTRACTS_HEADING}
            </div>
            {listbox(`${id}-heading`)}
          </div>
        ) : (
          // On tablet (744 to 1279), under the pill, right-aligned, 238px wide (--picker-menu-w, Adi's pick, Dec 21; was
          // 240, and w-max, fit content, before) and at least the pill, styled as an open note (rounded-note, the card edge,
          // shadow-card), its rows 6px inside its edge. Over the rows, since Dec 13, the same overline as the phone's:
          // "Contracts" (type-eyebrow in faint) in line with the rows' text (px-2.5 inside the menu's padding, as a row's
          // text), 8px under the menu's padding (a row's own top padding) and 8px above the first row, naming the listbox.
          <div
            ref={(el) => {
              menu.current = el;
            }}
            data-picker-menu="header"
            className={`absolute right-0 top-[calc(100%+6px)] z-40 w-(--picker-menu-w) min-w-full max-w-[calc(100vw-24px)] rounded-note border border-card-edge bg-surface p-1.5 shadow-card ${open ? "" : "pointer-events-none"}`}
          >
            <div id={`${id}-heading`} className="px-2.5 pt-2 type-eyebrow text-faint">
              {CONTRACTS_HEADING}
            </div>
            {listbox(`${id}-heading`)}
          </div>
        ))}
    </div>
  );
}
