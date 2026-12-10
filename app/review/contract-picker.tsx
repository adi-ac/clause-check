"use client";
// The header's contract picker (Adi, Dec 10, branch `button`), where there's no sidebar (below 1280): right of the
// header, left of the theme switch. Collapsed it's a note pill (white, the card edge, the pill's corners, padding and
// height) with a leading description icon sized like a note's state icon and a trailing chevron, and shows the
// company alone, as wide as the longest company so it doesn't jump between contracts. Open, a listbox styled like an
// open note (its corners, 1px edge and shadow): each contract's company with its title under it, a check beside the
// chosen one and the others aligned as if it were there. A button with aria-haspopup="listbox" and aria-expanded; in
// the list, the arrow keys, Home and End move, Enter or Space chooses, Escape, Tab or a click outside close it, and
// focus goes back to the button. Choosing a contract loads it as the sidebar does: at the top, every note collapsed.

import { createContext, useContext, useEffect, useId, useRef, useState } from "react";
import { Chevron, SHORT, type Props } from "./shared.tsx";
import { MS_VIEWBOX, PICKER_PATHS } from "./icons.ts";

/** Whether the collapsed picker leads with its description icon: yes in production; /proto/tablet tries it without. */
export const PickerIcon = createContext(true);

function go(id: string) {
  const url = new URL(location.href);
  url.searchParams.set("run", id);
  location.href = url.toString();
}

export function ContractPicker({ sample, samples, className = "" }: Pick<Props, "sample" | "samples"> & { className?: string }) {
  const withIcon = useContext(PickerIcon);
  const [open, setOpen] = useState(false);
  const chosen = Math.max(0, samples.findIndex((s) => s.id === sample.id));
  const [active, setActive] = useState(chosen);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const id = useId();
  const name = (s: { id: string; label: string }) => SHORT[s.id] ?? s.label;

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
        className="flex max-w-full cursor-pointer items-center gap-(--state-gap-note) rounded-note border border-card-edge bg-surface px-2.5 py-1.5 text-left hover:border-line-2 transition-[border-color,background-color] duration-150 ease-out active:bg-sunken pointer-coarse:min-h-11"
      >
        {withIcon && (
          // Not on phones (under 768): with the lockup and the switch the header would be 27px wider than a 390 screen.
          <svg aria-hidden viewBox={MS_VIEWBOX} fill="currentColor" className="size-(--state-icon) shrink-0 text-muted max-md:hidden">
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
        <Chevron key={String(open)} up={open} />
      </button>
      {open && (
        <ul
          ref={list}
          id={`${id}-list`}
          role="listbox"
          tabIndex={-1}
          aria-label="Contracts"
          aria-activedescendant={`${id}-${active}`}
          onKeyDown={onListKey}
          className="absolute right-0 top-[calc(100%+6px)] z-40 w-max min-w-full max-w-[calc(100vw-24px)] rounded-note border border-card-edge bg-surface p-1.5 shadow-card outline-none"
        >
          {samples.map((s, i) => (
            <li
              key={s.id}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === chosen}
              onPointerEnter={() => setActive(i)}
              onClick={() => (i === chosen ? close(true) : go(s.id))}
              className={`flex cursor-pointer items-start gap-(--state-gap-note) rounded-[10px] px-2.5 py-2 ${i === active ? "bg-sunken" : ""}`}
            >
              {/* The check's slot is there for every contract, so the names line up. */}
              <svg aria-hidden viewBox={MS_VIEWBOX} fill="currentColor" className={`mt-[2px] size-(--state-icon) shrink-0 text-ink ${i === chosen ? "" : "invisible"}`}>
                <path d={PICKER_PATHS.check} />
              </svg>
              <span>
                <span className="block font-medium text-ink">{name(s)}</span>
                <span className="mt-(--side-title-gap) block text-(length:--side-title-size) leading-(--side-title-leading) text-muted">{s.title}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
