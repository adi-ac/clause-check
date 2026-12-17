"use client";
// The handoff to counsel (BRIEF.md, "The handoff to counsel"; Adi's pick, Dec 15, from /proto/handoff, "Picked", with his
// changes; docs/decisions/2026-12-15-handoff.md). What Dana pastes into the email she sends counsel, built from her
// decisions by lib/handoff.ts (buildHandoff, structured fields only).
//   The entry is a pill in the header, "Email counsel" and the number of items for counsel (HandoffPill; AppHeader places it):
//   from 1280 left of the theme switch, from 768 to 1279 left of the contract picker, on a phone between the lockup and
//   the switch. Sending needs nothing first: untouched flags travel on their suggestion.
//   From 768 it opens a dialog over the review (HandoffDialog; Adi's pick, Dec 16, from /proto/handoff3, "C"; the page
//   of Dec 15 is set aside). Its header, a glass bar on the dialog's ground, holds Copy Email, Open in app and Close on
//   its right edge; below it the subject as a title in Drummond, then the email as counsel gets it, scrolling under the
//   header. It opens and closes on CSS transitions (globals.css, .handoff-dialog), so a close while it opens turns
//   around from where it is; focus moves to the email and stays in the dialog, and returns to the pill; Escape and a
//   click on the overlay close it; the review behind is inert.
//   On a phone it opens a sheet like the contract's (HandoffSheet, in queue.tsx): the count, Copy and Open in email, the
//   line about attaching the files, and the email.
//   Copy (Copy Email in the dialog) takes the body only, so it pastes cleanly into an email's body; on a phone the subject
//   has its own Copy. Open in email (Open in app in the dialog) fills in the subject and copies the body (half-built on
//   purpose: BRIEF.md). ClauseCheck never sends mail.

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Handoff } from "../../lib/handoff.ts";
import { mailtoSubject } from "../../lib/handoff.ts";
import { BTN_CHOSEN, BTN_OTHER, BTN_SUGGESTED } from "./flag-box.tsx";
import { BAR_PATHS, CHECK_PATH, COPY_PATH, HANDOFF_PATH, INFO_PATH, MS_VIEWBOX } from "./icons.ts";
import { CLOSE_BTN } from "./queue.tsx";
import { motionRoles } from "./motion.ts";
import { useSheetMotion } from "./sheet-motion.ts";

/** Every word the handoff's screens say (the email's own words are lib/handoff.ts's). */
export const HANDOFF_WORDS = {
  pill: "Email counsel",
  sheetTitle: "Email counsel",
  close: "Close",
  copy: "Copy",
  copied: "Copied",
  copySubject: "Copy subject",
  subjectCopied: "Subject copied",
  openEmail: "Open in email",
  copyEmail: "Copy email",
  emailCopied: "Email copied",
  /** The info alert above the email while some notes have no decision of Dana's (Dec 17, /proto/handoff6, wording A). */
  alert: (n: number) => `This email gathers every note sent to counsel. You haven’t decided ${n === 1 ? "1 note" : `${n} notes`} yet, so you can come back once you have.`,
  copiedBody: "Copied the body. The subject has its own Copy, above the email.",
  emailed: "The subject is filled in and the body is copied: paste it into the email.",
  preview: "What counsel gets",
  email: "The email",
} as const;

/** The handoff and its open state, held by the review screen (review-screen.tsx) for the pill, the dialog and the sheet. */
export interface HandoffState {
  h: Handoff;
  open: boolean;
  setOpen: (o: boolean) => void;
  /** The pill, so focus can return to it when the page or the sheet closes. */
  pill: React.RefObject<HTMLButtonElement | null>;
  /** For /proto pages only: other words for the pill and the phone sheet's title. /review never sets it. */
  words?: { pill?: string; sheetTitle?: string; count?: (n: number) => string };
  /** For /proto pages only: the pill's icon in place of inbox_text and its count dot, given the number of items. */
  pillIcon?: (n: number) => React.ReactNode;
  /** For /proto pages only: something above the email, in the phone's sheet and the dialog (set, it replaces the alert). */
  aboveEmail?: React.ReactNode;
  /** For /proto pages only: the phone bar's full-contract button, given what opens the contract. */
  barContract?: (openContract: () => void) => React.ReactNode;
  /** For /proto pages only: the dialog's copy button, given what copies the email and announces it. */
  copyButton?: (copy: () => Promise<void>) => React.ReactNode;
  /** For /proto pages only: everything inside the phone's sheet (its header and its scroller), given its parts. */
  sheetInside?: (p: { h: Handoff; close: () => void; closeRef: React.RefObject<HTMLButtonElement | null>; bodyRef: React.RefObject<HTMLDivElement | null> }) => React.ReactNode;
}
export const HandoffContext = createContext<HandoffState | null>(null);

async function writeClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const el = document.createElement("textarea");
    el.value = text;
    el.style.position = "fixed";
    el.style.opacity = "0";
    document.body.appendChild(el);
    el.select();
    document.execCommand("copy");
    el.remove();
  }
}

/** The header's pill (Adi's picks, Dec 16, /proto/handoff2): the tablet contract picker's look (contract-picker.tsx):
 *  a collapsed note's pill with the picker's padding, Material Symbols Rounded inbox_text (filled, 400) at a note's
 *  state icon's size in picker-icon, then "Email counsel" (Adi's pick, Dec 17, /proto/handoff5). The number of items for counsel is in a dot on the icon's top-right
 *  corner (--handoff-dot 13px, its number --handoff-dot-num 9px, page on handoff-dot, flag-icon's red raised to 4.5:1, ringed 2px in surface so it reads
 *  cut out of the icon; none when there are no items); the gap to the label grows by the dot's overhang. On a phone it
 *  keeps the fine pill's height and reaches 44px on touch through ::before, as the contract picker does there. */
const PILL =
  "relative flex h-(--pill-h) max-md:h-(--pill-h-fine) shrink-0 cursor-pointer items-center rounded-full border border-card-edge bg-surface pl-(--picker-pad-left) pr-(--picker-pad-right) whitespace-nowrap text-ink transition-[border-color,background-color] duration-150 ease-out hover:border-line-2 active:bg-sunken max-md:pointer-coarse:before:absolute max-md:pointer-coarse:before:inset-x-0 max-md:pointer-coarse:before:-inset-y-[5px]";
export const DOT =
  "absolute top-[calc(var(--handoff-dot)*-0.45)] right-[calc(var(--handoff-dot)*-0.4)] grid size-(--handoff-dot) place-items-center rounded-full bg-handoff-dot text-(length:--handoff-dot-num) leading-none font-semibold tabular-nums text-page shadow-[0_0_0_2px_var(--color-surface)]";

export function HandoffPill() {
  const s = useContext(HandoffContext);
  if (!s) return null;
  const n = s.h.tally.items;
  return (
    <button ref={s.pill} type="button" data-handoff-pill aria-expanded={s.open} onClick={() => s.setOpen(!s.open)} className={PILL}>
      {s.pillIcon ? s.pillIcon(n) : (
        <span className={`relative inline-grid ${n ? "mr-[calc(var(--picker-icon-gap)+var(--handoff-dot)*0.4)]" : "mr-(--picker-icon-gap)"}`}>
          <svg aria-hidden viewBox={MS_VIEWBOX} fill="currentColor" className="size-(--state-icon) text-picker-icon">
            <path d={HANDOFF_PATH} />
          </svg>
          {n > 0 && (
            <span aria-hidden className={DOT}>
              {n}
            </span>
          )}
        </span>
      )}
      <span className="font-medium">{s.words?.pill ?? HANDOFF_WORDS.pill}</span>
      <span className="sr-only">{s.words?.count ? s.words.count(n) : `, ${n} ${n === 1 ? "item" : "items"}`}</span>
    </button>
  );
}

// ---------- The step's parts ----------

/** The count before Copy (the phone's sheet). */
export function HandoffTally({ h }: { h: Handoff }) {
  const n = h.tally.items;
  return (
    <div>
      <p className="type-heading text-ink">{n ? `${n} ${n === 1 ? "item goes" : "items go"} to counsel` : "Nothing goes to counsel"}</p>
      <p className="mt-0.5 text-muted">
        {h.tally.confirmed} confirmed by you · {h.tally.leftAsSuggested} left as suggested
      </p>
    </div>
  );
}

const H = { note: "h-9 px-2 pointer-coarse:h-11", card: "h-11 px-3" } as const;

/** Copy (the suggested look: the step's one recommended action; filled, "Copied", for a moment after) and Open in email
 *  (the other look), with what each did said once it's done. */
export function HandoffActions({ h, size }: { h: Handoff; size: keyof typeof H }) {
  const [done, setDone] = useState<"" | "copy" | "email">("");
  const [said, setSaid] = useState("");
  const timer = useRef(0);
  useEffect(() => {
    setDone("");
    setSaid("");
  }, [h.body]);
  useEffect(() => () => clearTimeout(timer.current), []);
  const flash = (k: "copy" | "email", msg: string) => {
    setDone(k);
    setSaid(msg);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setDone(""), 2400);
  };
  return (
    <div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={async () => {
            await writeClipboard(h.body);
            flash("copy", HANDOFF_WORDS.copiedBody);
          }}
          className={`${done === "copy" ? BTN_CHOSEN : BTN_SUGGESTED} ${H[size]} flex-1`}
        >
          {done === "copy" ? HANDOFF_WORDS.copied : HANDOFF_WORDS.copy}
        </button>
        <button
          type="button"
          onClick={async () => {
            await writeClipboard(h.body);
            flash("email", HANDOFF_WORDS.emailed);
            const a = document.createElement("a");
            a.href = mailtoSubject(h);
            a.click();
          }}
          className={`${BTN_OTHER} ${H[size]} flex-1`}
        >
          {HANDOFF_WORDS.openEmail}
        </button>
      </div>
      <p aria-live="polite" className={`text-muted ${said ? "mt-2" : ""}`}>
        {said}
      </p>
    </div>
  );
}

/** The line about attaching the files (the phone's sheet). */
export function HandoffAttach({ h }: { h: Handoff }) {
  const f = h.attachments;
  return (
    <p className="text-ink-2 [overflow-wrap:anywhere]">
      Attach {f.length > 1 ? `${f.slice(0, -1).join(", ")} and ${f.at(-1)}` : f[0]} to the email yourself. ClauseCheck doesn&apos;t send mail.
    </p>
  );
}

/** Copy subject (Adi's pick, Dec 16): under Copy and Open in email, full width, the other look; "Subject copied" for a
 *  moment after. The email shows no Copy of its own. */
export function HandoffSubjectCopy({ h, size }: { h: Handoff; size: keyof typeof H }) {
  const [done, setDone] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <button
      type="button"
      onClick={async () => {
        await writeClipboard(h.subject);
        setDone(true);
        clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setDone(false), 2000);
      }}
      className={`${done ? BTN_CHOSEN : BTN_OTHER} ${H[size]} w-full`}
    >
      {done ? HANDOFF_WORDS.subjectCopied : HANDOFF_WORDS.copySubject}
    </button>
  );
}

/** Exactly what counsel gets: the subject shown as a title, then the plain-text body, on the inset ground, at most
 *  --handoff-measure wide. No Copy of its own (Dec 16): Copy and Copy subject are beside it, or above it on a phone. */
export function HandoffPreview({ h }: { h: Handoff }) {
  return (
    <figure aria-label={HANDOFF_WORDS.preview} className="m-0 max-w-[calc(var(--handoff-measure)+2rem+2px)] rounded-note border border-card-edge bg-inset">
      {/* The subject as a title (Adi's pick, Dec 16): the contract's title role, "Contract review: <vendor> <MSA>"; the
          email's subject line itself (what Copy subject takes) is unchanged. */}
      <div className="border-b border-line px-4 py-3">
        <h2 className="text-balance type-title text-doc-ink [overflow-wrap:anywhere]">Contract review: {h.contract}</h2>
      </div>
      <div className="px-4 py-4 leading-(--box-leading) whitespace-pre-wrap text-ink [overflow-wrap:anywhere]">{h.body}</div>
    </figure>
  );
}

// ---------- From 768: the dialog ----------

/** The dialog's two buttons, copy and Close, each in its own circle --handoff-btn across (36px, 44 on touch), on the
 *  phone bar's buttons' ground and shadow (shadow-seg). */
export const CLOSE_ROUND =
  "grid size-(--handoff-btn) shrink-0 cursor-pointer place-items-center rounded-full border border-transparent bg-surface text-ink-2 shadow-seg transition-[background-color,color] duration-150 ease-out hover:text-ink active:bg-sunken";

/** The dialog's copy button (Dec 17, /proto/handoff6): content_copy (outlined) in its own circle beside Close's; it
 *  copies the email's body, its icon is check for 1.5s, and "Email copied" is announced (polite). */
function CopyRound({ h, say }: { h: Handoff; say: (t: string) => void }) {
  const [done, setDone] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <button
      type="button"
      aria-label={done ? HANDOFF_WORDS.emailCopied : HANDOFF_WORDS.copyEmail}
      onClick={async () => {
        await writeClipboard(h.body);
        say("");
        requestAnimationFrame(() => say(HANDOFF_WORDS.emailCopied));
        setDone(true);
        clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setDone(false), 1500);
      }}
      className={CLOSE_ROUND}
    >
      <svg aria-hidden viewBox={MS_VIEWBOX} fill="currentColor" className="size-(--bar-icon)">
        <path d={done ? CHECK_PATH : COPY_PATH} />
      </svg>
    </button>
  );
}

/** The info alert above the email (Dec 17, /proto/handoff6), from 768 in the dialog and on a phone in the sheet: it
 *  says the email gathers every note sent to counsel and how many notes have no decision of Dana's; shown only while
 *  some don't. info (outlined) in the info role on a light blue ground (info-bg, info-edge), the text in ink. */
export function HandoffAlert({ h, className = "" }: { h: Handoff; className?: string }) {
  const n = h.tally.leftAsSuggested;
  if (!n) return null;
  return (
    <div role="note" className={`flex gap-2.5 rounded-alert border border-info-edge bg-info-bg py-3 pr-3.5 pl-3 leading-(--box-leading) ${className}`}>
      <svg aria-hidden viewBox={MS_VIEWBOX} fill="currentColor" className="mt-[calc((1lh-var(--alert-icon))/2)] size-(--alert-icon) shrink-0 text-info">
        <path d={INFO_PATH} />
      </svg>
      <p className="text-ink">{HANDOFF_WORDS.alert(n)}</p>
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
      className={`relative flex flex-col rounded-card border border-card-edge bg-surface shadow-card ${className}`}
    >
      {/* The glass bar on the dialog's ground, a layer over the scroller with the dialog's top corners, so nothing has to
          clip it (the phone sheet's way); it takes no clicks but its buttons'. */}
      <div ref={bar} className="app-bar pointer-events-none absolute inset-x-0 top-0 z-10 rounded-t-card [--color-page:var(--color-surface)]">
        <div className="flex items-start gap-2 p-(--handoff-bar-pad)">
          {/* The subject: as tall as the buttons for one line, two lines at most. It takes no pointer, so the wheel over
              it still scrolls the email. */}
          <div className="flex min-h-(--handoff-btn) min-w-0 flex-1 items-center pl-[calc(var(--handoff-subject-x)-var(--handoff-bar-pad))]">
            <h2 id="handoff-subject" className="line-clamp-2 text-balance type-heading text-ink">
              Contract review: {h.contract}
            </h2>
          </div>
          <div className="pointer-events-auto flex shrink-0 items-center gap-2">
            {s?.copyButton ? (
              s.copyButton(async () => {
                await writeClipboard(h.body);
                say("");
                requestAnimationFrame(() => say(HANDOFF_WORDS.emailCopied));
              })
            ) : (
              <CopyRound h={h} say={say} />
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
      {/* The email: a tab stop that takes focus when the dialog opens, so the keys scroll it. */}
      <div
        ref={body}
        tabIndex={0}
        aria-label={HANDOFF_WORDS.email}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-(--handoff-dialog-x) pt-[calc(var(--handoff-bar-h,calc(var(--handoff-bar-pad)*2+var(--handoff-btn)))+var(--doc-page-top))] pb-8 outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
      >
        {s?.aboveEmail !== undefined ? s.aboveEmail : <HandoffAlert h={h} className="mb-5" />}
        <div className="leading-(--box-leading) whitespace-pre-wrap text-ink [overflow-wrap:anywhere]">{h.body}</div>
      </div>
    </div>
  );
}

const FOCUSABLE = 'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
const isShown = (el: Element | null) => !!el && (el as HTMLElement).offsetParent !== null;

/** From 768: the dialog over the review. Mounted closed, shown on the next frame (so the transition has a start); on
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
    if (!open && was.current) [...document.querySelectorAll<HTMLElement>("[data-handoff-pill]")].find(isShown)?.focus({ preventScroll: true });
    was.current = open;
  }, [open, mounted]);

  // Escape closes; Tab stays inside.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return close();
      if (e.key !== "Tab" || !dialog.current) return;
      const f = [...dialog.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(isShown);
      if (!f.length) return;
      const at = document.activeElement;
      if (e.shiftKey && (at === f[0] || !dialog.current.contains(at))) {
        e.preventDefault();
        f[f.length - 1].focus();
      } else if (!e.shiftKey && (at === f[f.length - 1] || !dialog.current.contains(at))) {
        e.preventDefault();
        f[0].focus();
      }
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
          aria-labelledby="handoff-subject"
          data-open={shown || undefined}
          onTransitionEnd={onEnd}
          className="handoff-dialog h-(--handoff-dialog-h) max-h-full w-[min(100%,calc(var(--handoff-measure)+var(--handoff-dialog-x)*2))]"
        />
      </div>
    </div>
  );
}

// ---------- Under 768: the sheet ----------

/** The phone's step: a sheet like the contract's (queue.tsx), on the same motion (sheet-motion.ts), its top the note's,
 *  the page dimmed by its own shadow. Focus moves to Close when it opens and back to the pill when it closes. Hidden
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
      requestAnimationFrame(() => s?.pill.current?.focus({ preventScroll: true }));
    }
    was.current = open;
  }, [open, s]);

  // A tap outside closes it; Escape too (added after the click that opened it has finished).
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!sheet.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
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
      className={`fixed inset-x-0 bottom-0 z-40 top-[calc(env(safe-area-inset-top,0px)+var(--header-pad-top)+var(--header-h)+var(--note-gap-top))] flex flex-col rounded-t-card bg-surface shadow-[var(--shadow-sheet)] ${
        open ? "" : "pointer-events-none translate-y-[calc(100%+64px)] motion-reduce:translate-y-0"
      } ${open ? "" : shown ? "invisible [&>*]:visible" : "invisible"}`}
    >
      <div className="absolute inset-0 flex flex-col">
        <div aria-hidden className={`pointer-events-none absolute inset-0 -z-10 rounded-t-card bg-surface shadow-[var(--shadow-sheet)] ${!open && shown ? "" : "invisible"}`} />
        <div ref={scrim} aria-hidden className={`pointer-events-none absolute inset-0 rounded-t-card shadow-[0_0_0_100vmax_var(--color-scrim)] ${open ? "opacity-100" : "opacity-0"}`} />
        {s.sheetInside ? (
          s.sheetInside({ h, close: () => setOpen(false), closeRef: closeBtn, bodyRef: body })
        ) : (
          <>
            <div className="relative flex h-14 flex-none items-center justify-between pl-4 pr-3">
              <h2 className="type-heading text-ink">{s?.words?.sheetTitle ?? HANDOFF_WORDS.sheetTitle}</h2>
              <button ref={closeBtn} type="button" aria-label={HANDOFF_WORDS.close} onClick={() => setOpen(false)} className={CLOSE_BTN}>
                <svg aria-hidden viewBox={MS_VIEWBOX} fill="currentColor" className="size-(--bar-icon)">
                  <path d={BAR_PATHS.close} />
                </svg>
              </button>
            </div>
            <div ref={body} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <div className="space-y-4">
                <HandoffTally h={h} />
                <div className="space-y-2">
                  <HandoffActions h={h} size="card" />
                  <HandoffSubjectCopy h={h} size="card" />
                </div>
                <HandoffAttach h={h} />
                {s?.aboveEmail !== undefined ? s.aboveEmail : <HandoffAlert h={h} />}
                <HandoffPreview h={h} />
              </div>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
