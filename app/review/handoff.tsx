"use client";
// The handoff to counsel (BRIEF.md, "The handoff to counsel"; Adi's picks Dec 15–17, /proto/handoff to /proto/handoff7;
// docs/decisions/2026-12-15-handoff.md). What the reviewer pastes into the email to counsel, built from the review's decisions by
// lib/handoff.ts (buildHandoff, structured fields only): a memo, a brief rather than an email (Adi's pick, Dec 17).
//   The entry appears once she chooses "Send to counsel" on a note (Dec 17). From 744 it's a pill in the header (HandoffPill;
//   AppHeader places it, from 1280 left of the theme switch, from 744 to 1279 left of the contract picker): ballot (filled,
//   600) and "Counsel Brief", the number of items for counsel spoken; it fades in from 0.95 and keeps its place while
//   hidden, so nothing beside it moves. On a phone the bottom bar's contract button's container widens to hold a ballot
//   button (queue.tsx, BarContract).
//   From 744 it opens a dialog over the review (HandoffDialog; Dec 16): a glass header with the subject on the left and
//   the copy button and Close on the right, each in its own circle; a copy shows "Copied" under the button (CopyTip). Then
//   the info alert while notes are undecided, then the email. It opens and closes on CSS transitions (globals.css,
//   .handoff-dialog); focus moves to the email and stays in the dialog; Escape and a click on the overlay close it; the
//   review behind is inert.
//   On a phone it opens a sheet like the contract's (HandoffSheet, in queue.tsx), on its ground, with its header: the
//   copy and close buttons at the right edge ("Copied" under copy), then the subject, the alert and the email.
//   Copy takes the body only, so it pastes cleanly into an email's body. ClauseCheck never sends mail.

import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { Handoff } from "../../lib/handoff.ts";
import { BALLOT_PATH_600, BAR_PATHS, COPY_PATH, INFO_PATH, MS_VIEWBOX } from "./icons.ts";
import { CLOSE_BTN } from "./queue.tsx";
import { motionRoles } from "./motion.ts";
import { useSheetMotion } from "./sheet-motion.ts";

/** Every word the handoff's screens say (the email's own words are lib/handoff.ts's). */
export const HANDOFF_WORDS = {
  /** The pill's label and the phone sheet's name (Adi's pick, Dec 17, /proto/handoff7). */
  pill: "Counsel Brief",
  sheetTitle: "Counsel Brief",
  /** The phone sheet's overline above the subject (Adi's pick, Dec 17, /proto/handoff9). */
  overline: "Counsel brief",
  close: "Close",
  copyEmail: "Copy email",
  copied: "Copied",
  emailCopied: "Email copied",
  /** Under the copy button and announced when nothing reached the clipboard (Adi, Dec 17). */
  copyFailed: "Couldn’t copy",
  /** The alert's words while some notes have no decision made in review (Adi's words, Dec 17). They speak to whoever is
   *  using the app; the brief itself names no one. */
  alert: (n: number) =>
    `This brief gathers every note sent to counsel. You have ${n === 1 ? "1 undecided note" : `${n} undecided notes`}. Once you’ve decided ${n === 1 ? "it" : "them"}, check back here for a consolidated brief.`,
  email: "The email",
} as const;

/** The handoff and its open state, held by the review screen (review-screen.tsx) for the pill, the dialog and the sheet. */
export interface HandoffState {
  h: Handoff;
  open: boolean;
  setOpen: (o: boolean) => void;
  /** Whether "Send to counsel" is chosen on any note: the pill and the bar's mail button show only then. */
  sent: boolean;
  /** The pill. */
  pill: React.RefObject<HTMLButtonElement | null>;
  /** For /proto pages only: other words for the pill and the phone sheet's name. /review never sets it. */
  words?: { pill?: string; sheetTitle?: string; count?: (n: number) => string };
  /** For /proto pages only: the pill's icon in place of mail, given the number of items. */
  pillIcon?: (n: number) => React.ReactNode;
  /** For /proto pages only: something above the email, in the phone's sheet and the dialog (set, it replaces the alert). */
  aboveEmail?: React.ReactNode;
  /** For /proto pages only: the phone bar's contract button and its container, given what opens the contract. */
  barContract?: (openContract: () => void) => React.ReactNode;
  /** For /proto pages only: the dialog's copy button, given what copies the email and announces it. */
  copyButton?: (copy: () => Promise<boolean>) => React.ReactNode;
  /** For /proto pages only: everything inside the phone's sheet (its header and its scroller), given its parts. */
  sheetInside?: (p: { h: Handoff; close: () => void; closeRef: React.RefObject<HTMLButtonElement | null>; bodyRef: React.RefObject<HTMLDivElement | null> }) => React.ReactNode;
}
export const HandoffContext = createContext<HandoffState | null>(null);

/** Copies the text and says whether it worked: the Clipboard API, else a hidden textarea and execCommand, whose result
 *  counts. False when neither reached the clipboard (permissions refused, an old embedded browser). */
export async function writeClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const el = document.createElement("textarea");
    el.value = text;
    el.setAttribute("readonly", "");
    el.style.position = "fixed";
    el.style.opacity = "0";
    document.body.appendChild(el);
    el.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    el.remove();
    return ok;
  }
}

/** The pill's and the bar's mail button's accessible name: "Counsel Brief, 4 items". */
export function entryName(s: HandoffState) {
  const n = s.h.tally.items;
  return `${s.words?.pill ?? HANDOFF_WORDS.pill}${s.words?.count ? s.words.count(n) : `, ${n} ${n === 1 ? "item" : "items"}`}`;
}

/** The header's pill, 744 and up (Adi's picks, Dec 17, /proto/handoff7): the tablet contract picker's look
 *  (contract-picker.tsx), a collapsed note's pill with the picker's padding; Material Symbols Rounded mail (filled, 600,
 *  like the note box's state icons, at --state-icon-box) in picker-icon, then "Counsel Brief"; the number of items for
 *  counsel only spoken. It shows once "Send to counsel" is chosen on a note (.handoff-pill[data-shown] in globals.css:
 *  in from 0.95 over 200ms, out over 140ms, a fade under Reduce motion); until then it keeps its place, invisible. Phones
 *  have no pill: the bottom bar's mail button stands in for it (queue.tsx). */
const PILL =
  "handoff-pill tap-area relative flex h-(--pill-h) shrink-0 cursor-pointer items-center rounded-full border border-card-edge bg-surface pl-(--picker-pad-left) pr-(--handoff-pill-pad-right) whitespace-nowrap text-ink hover:border-pill-hover active:bg-sunken max-md:hidden";

export function HandoffPill() {
  const s = useContext(HandoffContext);
  if (!s) return null;
  const n = s.h.tally.items;
  return (
    <button ref={s.pill} type="button" data-handoff-pill data-handoff-entry data-shown={s.sent || undefined} aria-haspopup="dialog" aria-expanded={s.open} aria-label={entryName(s)} onClick={() => s.setOpen(!s.open)} className={PILL}>
      {s.pillIcon ? (
        s.pillIcon(n)
      ) : (
        <span className="mr-(--picker-icon-gap) inline-grid">
          <svg aria-hidden viewBox={MS_VIEWBOX} fill="currentColor" className="size-(--state-icon-box) text-picker-icon">
            <path d={BALLOT_PATH_600} />
          </svg>
        </span>
      )}
      <span className="font-medium">{s.words?.pill ?? HANDOFF_WORDS.pill}</span>
    </button>
  );
}

// ---------- From 744: the dialog ----------

/** The dialog's two buttons, copy and Close, each in its own circle --handoff-btn across (36px, with a 44 × 44 tap area on
 *  touch, the two meeting in the 8px between them: tap-area), on their own ground (dialog-btn: white in light; in dark
 *  0.285, lighter than the dialog's 0.219; Adi's pick, Dec 17) and the phone bar's buttons' shadow (shadow-seg, its white-10% inward stroke in dark). Hover and pressed have their own grounds
 *  (dialog-btn-hover, dialog-btn-press; Adi's pick, Dec 17, /proto/brief-dark2): in dark 0.32 and 0.30, in light white
 *  and sunken's gray as before; the icon ink-2 at rest, ink on hover; the focus ring is the app's. */
export const CLOSE_ROUND =
  "tap-area [--tap-x:calc((100%-var(--tap-h))/2)] grid size-(--handoff-btn) shrink-0 cursor-pointer place-items-center rounded-full border border-transparent bg-dialog-btn text-ink-2 shadow-seg transition-[background-color,color] duration-150 ease-out hover:bg-dialog-btn-hover hover:text-ink active:bg-dialog-btn-press";

/** The copy button, in the dialog (a CLOSE_ROUND) and the phone's sheet (a CLOSE_BTN): content_copy (outlined), which
 *  never changes. A click copies the body and shows "Copied" under it (.copy-tip, words only, --radius-tip) for --tip-hold
 *  (1.2s), or "Couldn’t copy" when nothing reached the clipboard (Dec 17); no hover tooltip (Adi, Dec 17). `copy` says
 *  whether it worked, and announces it (polite): "Email copied" or "Couldn’t copy". */
export function CopyTip({ copy, className = CLOSE_ROUND, preview }: { copy: () => Promise<boolean>; className?: string; preview?: "copied" | "failed" }) {
  // What the tip says, kept while it fades out, so a failure's words don't turn into "Copied" on the way out. `preview`
  // (/system only; production never passes it): the tip is shown from the first render in that state and stays, and a
  // click copies nothing, so /system can draw the real tip.
  const [shown, setShown] = useState(!!preview);
  const [failed, setFailed] = useState(preview === "failed");
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <div className="relative">
      <button
        type="button"
        aria-label={HANDOFF_WORDS.copyEmail}
        onClick={async () => {
          if (preview) return;
          const ok = await copy();
          setFailed(!ok);
          setShown(true);
          clearTimeout(timer.current);
          timer.current = window.setTimeout(() => setShown(false), motionRoles().tipHold);
        }}
        className={className}
      >
        <svg aria-hidden viewBox={MS_VIEWBOX} fill="currentColor" className="size-(--bar-icon)">
          <path d={COPY_PATH} />
        </svg>
      </button>
      <span aria-hidden data-copy-tip data-failed={failed || undefined} className="copy-tip" data-shown={shown || undefined}>
        {failed ? HANDOFF_WORDS.copyFailed : HANDOFF_WORDS.copied}
      </span>
    </div>
  );
}

/** The info alert above the email (Adi's picks, Dec 17, /proto/handoff7), after MUI's standard info Alert: from 744 in
 *  the dialog and on a phone in the sheet, only while some notes have no decision made in review. It says the email gathers
 *  every note sent to counsel and how many are undecided. A light blue ground (alert-bg), no border, --radius-alert
 *  corners; info (outlined, --alert-icon) in alert-icon on the left, --alert-icon-gap from the words; the words in
 *  alert-fg (type-alert). */
export function HandoffAlert({ h, className = "" }: { h: Handoff; className?: string }) {
  const n = h.tally.leftAsSuggested;
  if (!n) return null;
  return (
    <div role="note" className={`flex items-center rounded-alert bg-alert-bg px-(--alert-pad-x) py-(--alert-pad-y) text-alert-fg ${className}`}>
      <svg aria-hidden viewBox={MS_VIEWBOX} fill="currentColor" className="mr-(--alert-icon-gap) size-(--alert-icon) shrink-0 text-alert-icon">
        <path d={INFO_PATH} />
      </svg>
      <p className="py-(--alert-text-pad-y) type-alert">{HANDOFF_WORDS.alert(n)}</p>
    </div>
  );
}

/** The dialog's card: the glass header (the subject on the left, --handoff-subject-x from the dialog's edge, in
 *  type-heading, two lines at most; on the right the copy button and Close, each in its own circle (Dec 17,
 *  /proto/handoff6), --handoff-bar-pad on every side, so Close sits as far from the top as from the right), then the info
 *  alert while some notes are undecided, then the email, which scrolls under it in the tool's text.
 *  /system draws it in place. */
export function HandoffDialogCard({ h, onClose, body, ref, className = "", ...rest }: { h: Handoff; onClose: () => void; body?: React.RefObject<HTMLDivElement | null>; ref?: React.Ref<HTMLDivElement> } & React.HTMLAttributes<HTMLDivElement>) {
  const s = useContext(HandoffContext);
  const said = useRef<HTMLParagraphElement>(null);
  const say = (t: string) => {
    if (said.current) said.current.textContent = t;
  };
  const copyEmail = async () => {
    const ok = await writeClipboard(h.body);
    say("");
    requestAnimationFrame(() => say(ok ? HANDOFF_WORDS.emailCopied : HANDOFF_WORDS.copyFailed));
    return ok;
  };
  // The subject's id, unique per card (/system draws two), labels the dialog.
  const subjectId = useId();
  // The header's height (one line of subject or two), for the email's top padding: --handoff-bar-h on the card.
  const bar = useRef<HTMLDivElement>(null);
  const [barH, setBarH] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = bar.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBarH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div
      ref={ref}
      {...rest}
      style={barH === null ? rest.style : { ...rest.style, ["--handoff-bar-h" as string]: `${barH}px` }}
      aria-labelledby={rest.role === "dialog" ? subjectId : undefined}
      className={`relative flex flex-col rounded-card border border-card-edge bg-surface shadow-card ${className}`}
    >
      {/* The glass bar on the dialog's ground, a layer over the scroller with the dialog's top corners, so nothing has to
          clip it (the phone sheet's way); it takes no clicks but its buttons'. */}
      <div ref={bar} className="app-bar pointer-events-none absolute inset-x-0 top-0 z-10 rounded-t-card [--color-page:var(--color-surface)]">
        <div className="flex items-start gap-2 p-(--handoff-bar-pad)">
          {/* The subject: as tall as the buttons for one line, two lines at most. It takes no pointer, so the wheel over
              it still scrolls the email. */}
          <div className="flex min-h-(--handoff-btn) min-w-0 flex-1 items-center pl-[calc(var(--handoff-subject-x)-var(--handoff-bar-pad))]">
            <h2 id={subjectId} className="line-clamp-2 text-balance type-heading text-ink">
              Contract review: {h.contract}
            </h2>
          </div>
          <div className="pointer-events-auto flex shrink-0 items-center gap-2">
            {s?.copyButton ? (
              s.copyButton(copyEmail)
            ) : (
              <CopyTip copy={copyEmail} />
            )}
            <button type="button" aria-label={HANDOFF_WORDS.close} onClick={onClose} className={CLOSE_ROUND}>
              <svg aria-hidden viewBox={MS_VIEWBOX} fill="currentColor" className="size-(--bar-icon)">
                <path d={BAR_PATHS.close} />
              </svg>
            </button>
          </div>
        </div>
      </div>
      <p ref={said} aria-live="polite" className="sr-only" />
      {/* The email: a tab stop that takes focus when the dialog opens, so the keys scroll it. No scrollbar (Adi, Dec 17, as
          the phone's note and sheet): it scrolls by wheel, trackpad, touch and keys all the same. */}
      <div
        ref={body}
        tabIndex={0}
        role="region"
        aria-label={HANDOFF_WORDS.email}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-(--handoff-dialog-x) pt-[calc(var(--handoff-bar-h,calc(var(--handoff-bar-pad)*2+var(--handoff-btn)))+var(--handoff-body-top))] pb-8 outline-none [scrollbar-width:none] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus [&::-webkit-scrollbar]:hidden"
      >
        {s?.aboveEmail !== undefined ? s.aboveEmail : <HandoffAlert h={h} className="mb-5" />}
        <div className="leading-(--box-leading) whitespace-pre-wrap text-ink [overflow-wrap:anywhere]">{h.body}</div>
      </div>
    </div>
  );
}

const FOCUSABLE = 'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
const isShown = (el: Element | null) => !!el && (el as HTMLElement).offsetParent !== null;
/** Keeps Tab inside a modal (the dialog from 744, the sheet below): past the last stop to the first, before the first to
 *  the last, and from anywhere outside to the nearer end. */
function trapTab(e: KeyboardEvent, box: HTMLElement | null) {
  if (e.key !== "Tab" || !box) return;
  const f = [...box.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(isShown);
  if (!f.length) return;
  const at = document.activeElement;
  if (e.shiftKey && (at === f[0] || !box.contains(at))) {
    e.preventDefault();
    f[f.length - 1].focus();
  } else if (!e.shiftKey && (at === f[f.length - 1] || !box.contains(at))) {
    e.preventDefault();
    f[0].focus();
  }
}

/** From 744: the dialog over the review. Mounted closed, shown on the next frame (so the transition has a start); on
 *  close [data-open] goes at once (the overlay and the dialog stop taking clicks) and it unmounts when the dialog's
 *  opacity transition ends, with a timer as the floor. An open while it closes cancels that and turns it around. */
export function HandoffDialog() {
  const s = useContext(HandoffContext);
  const open = !!s?.open;
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState(false);
  const dialog = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const floor = useRef(0);
  const close = useCallback(() => s?.setOpen(false), [s]);

  useLayoutEffect(() => {
    clearTimeout(floor.current);
    if (open) {
      // Still on screen (closing): turn around at once, from where it is.
      if (dialog.current) {
        setShown(true);
        return;
      }
      setMounted(true);
      let b = 0;
      const a = requestAnimationFrame(() => (b = requestAnimationFrame(() => setShown(true))));
      return () => {
        cancelAnimationFrame(a);
        cancelAnimationFrame(b);
      };
    }
    setShown(false);
    // The floor, only for a close whose transitionend never comes: --motion-handoff-out (in ms through motionRoles(); the
    // built CSS writes it as .16s) and a second's margin, so a close slowed in DevTools isn't cut. Until then it's
    // invisible and takes no clicks.
    floor.current = window.setTimeout(() => setMounted(false), motionRoles().handoffOut + 1000);
    return () => clearTimeout(floor.current);
  }, [open]);
  const onEnd = (e: React.TransitionEvent) => {
    if (e.target === dialog.current && e.propertyName === "opacity" && !s?.open) {
      clearTimeout(floor.current);
      setMounted(false);
    }
  };

  // Focus: to the email when it opens (the keys scroll it), back to the pill showing when it closes.
  const was = useRef(false);
  useEffect(() => {
    if (open && mounted) {
      body.current?.focus({ preventScroll: true });
      if (body.current) body.current.scrollTop = 0;
    }
    if (!open && was.current) [...document.querySelectorAll<HTMLElement>("[data-handoff-entry]")].find(isShown)?.focus({ preventScroll: true });
    was.current = open;
  }, [open, mounted]);

  // Escape closes; Tab stays inside.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return close();
      trapTab(e, dialog.current);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, close]);

  if (!s || !mounted) return null;
  return (
    // The layer takes no clicks of its own: only the overlay and the dialog do, and only while open, so a click while it
    // closes goes through to the review.
    <div className="pointer-events-none fixed inset-0 z-50">
      {/* The overlay: the page's ground (white, black in dark) at --handoff-veil over a --handoff-blur backdrop blur. */}
      <div aria-hidden data-open={shown || undefined} onClick={close} className="handoff-overlay absolute inset-0" />
      {/* One row as tall as the layer less its padding, so the dialog's max-h-full holds it on screen and its email
          scrolls. */}
      <div className="absolute inset-0 grid grid-rows-[minmax(0,1fr)] place-items-center px-(--handoff-dialog-x) py-(--handoff-dialog-y)">
        <HandoffDialogCard
          ref={dialog}
          h={s.h}
          onClose={close}
          body={body}
          role="dialog"
          aria-modal
          data-open={shown || undefined}
          onTransitionEnd={onEnd}
          className="handoff-dialog h-(--handoff-dialog-h) max-h-full w-[min(100%,calc(var(--handoff-measure)+var(--handoff-dialog-x)*2))]"
        />
      </div>
    </div>
  );
}

// ---------- Under 744: the sheet ----------

/** The phone's step: a sheet like the contract's (queue.tsx), on the same motion (sheet-motion.ts), its top the note's,
 *  the page dimmed by its own shadow. Focus moves to Close when it opens and back to the bar's mail button when it
 *  closes. Hidden
 *  (visibility: hidden) when closed, as the contract sheet is, so Safari doesn't tint its toolbar from it. */
export function HandoffSheet() {
  const s = useContext(HandoffContext);
  const open = !!s?.open;
  const setOpen = useCallback((o: boolean) => s?.setOpen(o), [s]);
  const sheet = useRef<HTMLElement>(null);
  const scrim = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const [shown, setShown] = useState(false);
  const was = useRef(false);
  if (open && !shown) setShown(true);

  useEffect(() => {
    if (open) {
      if (body.current) body.current.scrollTop = 0;
      closeBtn.current?.focus({ preventScroll: true });
    } else if (was.current) {
      requestAnimationFrame(() => [...document.querySelectorAll<HTMLElement>("[data-handoff-entry]")].find(isShown)?.focus({ preventScroll: true }));
    }
    was.current = open;
  }, [open, s]);

  // A tap outside closes it; Escape too (added after the click that opened it has finished); Tab stays inside, as in the
  // dialog (Dec 17).
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!sheet.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return setOpen(false);
      trapTab(e, sheet.current);
    };
    const id = setTimeout(() => window.addEventListener("click", onClick));
    document.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(id);
      window.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, setOpen]);

  useSheetMotion(open, setOpen, { sheet, scrim, body }, () => setShown(false));
  if (!s) return null;
  const { h } = s;
  return (
    <aside
      ref={sheet}
      aria-label={s?.words?.sheetTitle ?? HANDOFF_WORDS.sheetTitle}
      role="dialog"
      aria-modal={open || undefined}
      inert={!open}
      className={`fixed inset-x-0 bottom-0 z-40 top-[calc(env(safe-area-inset-top,0px)+var(--header-pad-top)+var(--header-h)+var(--note-gap-top))] flex flex-col rounded-t-card bg-excerpt shadow-[var(--shadow-sheet)] ${
        open ? "" : "pointer-events-none translate-y-[calc(100%+64px)] motion-reduce:translate-y-0"
      } ${open ? "" : shown ? "invisible [&>*]:visible" : "invisible"}`}
    >
      <div className="absolute inset-0 flex flex-col">
        <div aria-hidden className={`pointer-events-none absolute inset-0 -z-10 rounded-t-card bg-excerpt shadow-[var(--shadow-sheet)] ${!open && shown ? "" : "invisible"}`} />
        <div ref={scrim} aria-hidden className={`pointer-events-none absolute inset-0 rounded-t-card shadow-[0_0_0_100vmax_var(--color-scrim)] ${open ? "opacity-100" : "opacity-0"}`} />
        {s.sheetInside ? (
          s.sheetInside({ h, close: () => setOpen(false), closeRef: closeBtn, bodyRef: body })
        ) : (
          <HandoffSheetInside h={h} close={() => setOpen(false)} closeRef={closeBtn} bodyRef={body} />
        )}
      </div>
    </aside>
  );
}

/** Inside the phone's sheet (Adi's picks, Dec 17, /proto/handoff7 and handoff8), on the contract sheet's ground
 *  (excerpt): its header is the contract sheet's (queue.tsx), the handle's strip, then a 56px glass bar (.app-bar) over
 *  the scroller, solid over the strip, with the copy and close buttons at its right edge, each a CLOSE_BTN in its own
 *  circle, close where the contract's sits; a copy shows "Copied" under the copy button for --tip-hold and announces
 *  "Email copied". The scroller starts under the strip with the bar's height as padding, then --sheet-body-top (32px,
 *  the contract sheet's role too, so both sheets' content starts in one place; Adi, Dec 17, /proto/handoff9); in it the
 *  overline "Counsel brief" (type-eyebrow in faint, like the Contracts overline) --handoff-overline-gap (6px) above
 *  the subject as the dialog shows it ("Contract review: <contract>", type-heading), the alert while notes are
 *  undecided, and the email's body. Its bottom edge is the contract sheet's fade (.sheet-fade, Dec 21), the scroller
 *  ending with --sheet-fade more room. /system draws it in place. */
export function HandoffSheetInside({ h, close, closeRef, bodyRef }: { h: Handoff; close: () => void; closeRef: React.RefObject<HTMLButtonElement | null>; bodyRef: React.RefObject<HTMLDivElement | null> }) {
  const s = useContext(HandoffContext);
  const said = useRef<HTMLParagraphElement>(null);
  return (
    <>
      {/* The email, named and a tab stop as in the dialog (Dec 17), so the keys scroll it. */}
      <div
        ref={bodyRef}
        tabIndex={0}
        role="region"
        aria-label={HANDOFF_WORDS.email}
        className="mt-3 min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-14 pb-[calc(1.25rem+var(--sheet-fade)+env(safe-area-inset-bottom,0px))] outline-none [scrollbar-width:none] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus [&::-webkit-scrollbar]:hidden"
      >
        <div className="space-y-4 pt-(--sheet-body-top)">
          <div>
            <p className="mb-(--handoff-overline-gap) type-eyebrow text-faint">{HANDOFF_WORDS.overline}</p>
            <h2 className="type-heading text-ink [overflow-wrap:anywhere]">Contract review: {h.contract}</h2>
          </div>
          {s?.aboveEmail !== undefined ? s.aboveEmail : <HandoffAlert h={h} />}
          <div className="leading-(--box-leading) whitespace-pre-wrap text-ink [overflow-wrap:anywhere]">{h.body}</div>
        </div>
      </div>
      <div className="app-bar pointer-events-none absolute inset-x-0 top-0 z-10 rounded-t-card [--app-bar-solid:0.75rem] [--color-page:var(--color-excerpt)]">
        <div aria-hidden className="mx-auto mt-2 h-1 w-9 rounded-full bg-line-2" />
        <div className="flex h-14 items-center justify-end gap-2 px-3 [&>*]:pointer-events-auto">
          <CopyTip
            className={CLOSE_BTN}
            copy={async () => {
              const ok = await writeClipboard(h.body);
              if (said.current) said.current.textContent = "";
              requestAnimationFrame(() => said.current && (said.current.textContent = ok ? HANDOFF_WORDS.emailCopied : HANDOFF_WORDS.copyFailed));
              return ok;
            }}
          />
          <button ref={closeRef} type="button" aria-label={HANDOFF_WORDS.close} onClick={close} className={CLOSE_BTN}>
            <svg aria-hidden viewBox={MS_VIEWBOX} fill="currentColor" className="size-(--bar-icon)">
              <path d={BAR_PATHS.close} />
            </svg>
          </button>
        </div>
      </div>
      {/* The bottom edge's fade, the contract sheet's (.sheet-fade, queue.tsx; Dec 21): solid over the home indicator,
          fading over --sheet-fade above it; the scroller ends with that room, so the email's last line rests clear. */}
      <div aria-hidden className="sheet-fade" />
      <p ref={said} aria-live="polite" className="sr-only" />
    </>
  );
}
