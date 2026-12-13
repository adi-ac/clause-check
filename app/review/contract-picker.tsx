"use client";
// The header's contract picker (Adi, Dec 10, branch `button`), where there's no sidebar (below 1280): right of the
// header, left of the theme switch. Collapsed it's a note pill (white, the card edge, the pill's corners, padding and
// height) with a leading description icon, sized like a note's state icon and in its own blue (picker-icon), and a
// trailing chevron, and shows the
// company alone, as wide as the longest company so it doesn't jump between contracts. Open, a listbox styled like an
// open note (its corners, 1px edge and shadow): each contract's company with its title under it at the menu's
// padding, the chosen one's company in 600 (Dec 10; a check marked it before). A button with aria-haspopup="listbox" and aria-expanded; in
// the list, the arrow keys, Home and End move, Enter or Space chooses, Escape, Tab or a click outside close it, and
// focus goes back to the button. Choosing a contract loads it as the sidebar does: at the top, every note collapsed.
// On a phone (Dec 11, branch mobile) it's in the bottom bar instead (place="bar"): 44px tall (--bar-h), no leading
// icon, a trailing unfold_more when closed and unfold_less when open (Material Symbols Rounded, outlined, weight 400
// since Dec 12, at the state icons' size); its menu's highlighted row is menu-active-tab, as on tablet (Dec 12; was
// sunken, the same value in light), and its menu opens upward, as wide as the note with its bottom on the note's (since Dec 11).

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Chevron, SHORT, type Props } from "./shared.tsx";
import { BAR_PATHS, MS_VIEWBOX, PICKER_PATHS } from "./icons.ts";
import { motionRoles, reducedMotion } from "./motion.ts";

/** The phone menu's way in or out (the Motion roles): a fade and rise from the bar's side; a fade alone under Reduce
 *  motion. Leaving, it holds its last frame until the menu unmounts. */
function menuMotion(el: HTMLElement, entering: boolean) {
  const m = motionRoles();
  const fill: FillMode = entering ? "none" : "forwards";
  if (reducedMotion()) {
    return el.animate([{ opacity: entering ? 0 : 1 }, { opacity: entering ? 1 : 0 }], { duration: entering ? m.menuFadeIn : m.menuFadeOut, easing: "ease-out", fill });
  }
  const away = `translate3d(0,${entering ? m.menuRise : m.menuSink}px,0) scale(${m.menuScale})`;
  return el.animate(
    entering ? [{ opacity: 0, transform: away }, { opacity: 1, transform: "none" }] : [{ opacity: 1, transform: "none" }, { opacity: 0, transform: away }],
    { duration: entering ? m.menuIn : m.menuOut, easing: m.easeDrawer, fill },
  );
}

function go(id: string) {
  const url = new URL(location.href);
  url.searchParams.set("run", id);
  location.href = url.toString();
}

export function ContractPicker({ sample, samples, className = "", place = "header" }: Pick<Props, "sample" | "samples"> & { className?: string; place?: "header" | "bar" }) {
  const bar = place === "bar";
  const [open, setOpen] = useState(false);
  const chosen = Math.max(0, samples.findIndex((s) => s.id === sample.id));
  const [active, setActive] = useState(chosen);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const id = useId();
  const name = (s: { id: string; label: string }) => SHORT[s.id] ?? s.label;

  // The phone's menu (place="bar") moves (Adi's pick, Dec 13, from /proto/motion; the Motion roles in globals.css): it
  // stays mounted while it leaves, so it can go the way it came. In, from the bar's side (transform-origin bottom): it
  // rises --motion-menu-rise (6px) while it fades in and grows from --motion-menu-scale (0.98), over --motion-menu-in
  // (300ms) on --ease-drawer; out faster, --motion-menu-out (200ms), back to 0.98 and --motion-menu-sink (4px) down.
  // Reduce motion: opacity only, 150ms in and 100ms out. On tablet the menu appears and goes in one frame.
  const [mounted, setMounted] = useState(false);
  useLayoutEffect(() => {
    if (open) {
      setMounted(true);
      return;
    }
    const el = list.current;
    if (!bar || !el || !mounted) {
      setMounted(false);
      return;
    }
    const a = menuMotion(el, false);
    a.onfinish = () => setMounted(false);
    return () => a.cancel();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useLayoutEffect(() => {
    const el = list.current;
    if (!open || !mounted || !bar || !el) return;
    menuMotion(el, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mounted]);

  const close = (focus: boolean) => {
    setOpen(false);
    if (focus) button.current?.focus();
  };

  // Open: the chosen contract is active and the list takes focus; a pointer press outside closes it.
  useEffect(() => {
    if (!open) return;
    setActive(chosen);
    list.current?.focus();
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) close(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open, chosen]);

  const onListKey = (e: React.KeyboardEvent) => {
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

  return (
    <div ref={root} className={`relative min-w-0 ${className}`}>
      <button
        ref={button}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        onClick={() => setOpen((o) => !o)}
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
        {/* In its own blue (picker-icon, Dec 10). Not on phones (under 768): with the lockup and the switch the header
            would be 27px wider than a 390 screen. Never in the phone's bottom bar, where a button of its own opens the
            full contract with it. */}
        {!bar && (
          <svg aria-hidden viewBox={MS_VIEWBOX} fill="currentColor" className="mr-(--picker-icon-gap) size-(--state-icon) shrink-0 text-picker-icon max-md:hidden">
            <path d={PICKER_PATHS.contract} />
          </svg>
        )}
        <span className="sr-only">Contract: </span>
        {/* As wide as the longest company: every name in one grid cell, all but the chosen one invisible. */}
        {/* On a narrow phone (under about 382 wide) the name gives way, with an ellipsis, before the header overflows. */}
        <span className="grid min-w-0 font-medium text-ink">
          {samples.map((s, i) => (
            <span key={s.id} aria-hidden={i !== chosen || undefined} className={`col-start-1 row-start-1 truncate ${i === chosen ? "" : "invisible"}`}>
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
      {(open || (bar && mounted)) && (
        <ul
          ref={list}
          id={`${id}-list`}
          role="listbox"
          tabIndex={-1}
          aria-label="Contracts"
          aria-activedescendant={`${id}-${active}`}
          onKeyDown={onListKey}
          className={`z-40 border-card-edge bg-surface shadow-card outline-none ${open ? "" : "pointer-events-none"} ${bar ? "origin-bottom" : ""} ${
            bar
              ? // On a phone (Adi's picks, Dec 11, /proto/phone3 and phone4): as wide as the note, at its side margins, its
                // bottom on the note's bottom just above the bar, the note's corners (rounded-card, 24px), its rows
                // --menu-bar-gap inside its edge.
                "fixed left-[max(0.75rem,env(safe-area-inset-left,0px))] right-[max(0.75rem,env(safe-area-inset-right,0px))] bottom-[calc(var(--bar-h)+max(0.75rem,env(safe-area-inset-bottom,0px))+var(--note-gap-bottom))] rounded-card border-(length:--menu-bar-edge) p-(--menu-bar-gap)"
              : "absolute right-0 top-[calc(100%+6px)] w-max min-w-full max-w-[calc(100vw-24px)] rounded-note border p-1.5"
          }`}
        >
          {samples.map((s, i) => (
            <li
              key={s.id}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === chosen}
              onPointerEnter={() => setActive(i)}
              onClick={() => (i === chosen ? close(true) : go(s.id))}
              className={`block cursor-pointer py-2 ${bar ? "rounded-(--menu-bar-row-radius) px-(--menu-bar-row-x)" : "rounded-[10px] px-2.5"} ${i === active ? "bg-menu-active-tab" : ""}`}
            >
              {/* No check (Adi, Dec 10): the chosen contract's company is in 600, the others in the pill's 500. */}
              <span className={`block text-ink ${i === chosen ? "font-semibold" : "font-medium"}`}>{name(s)}</span>
              <span className="mt-(--side-title-gap) block text-(length:--side-title-size) leading-(--side-title-leading) text-muted">{s.title}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
