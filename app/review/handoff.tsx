"use client";
// The handoff to counsel (BRIEF.md, "The handoff to counsel"; Adi's pick, Dec 15, from /proto/handoff, "Picked", with his
// changes; docs/decisions/2026-12-15-handoff.md). What Dana pastes into the email she sends counsel, built from her
// decisions by lib/handoff.ts (buildHandoff, structured fields only).
//   The entry is a pill in the header, "Handoff" and the number of items for counsel (HandoffPill; AppHeader places it):
//   from 1280 left of the theme switch, from 768 to 1279 left of the contract picker, on a phone between the lockup and
//   the switch. Sending needs nothing first: untouched flags travel on their suggestion.
//   From 768 it opens a page of its own in place of the review (HandoffPage; review-screen.tsx keeps the review mounted
//   and hidden under it, so the back button, or Escape, returns to it as Dana left it: the same scroll, the same note
//   open). The header is the review's own (AppHeader), so nothing in it moves. The page: the back button, the contract
//   (its company as the title, its title under it), the summary (what's in the handoff, counted) and Copy and Open in
//   email, beside the email as counsel gets it.
//   On a phone it opens a sheet like the contract's (HandoffSheet, in queue.tsx): the count, Copy and Open in email, the
//   line about attaching the files, and the email.
//   Copy takes the body only, so it pastes cleanly into an email's body; the subject has its own Copy beside it. Open in
//   email fills in the subject and copies the body (half-built on purpose: BRIEF.md). ClauseCheck never sends mail.

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { Handoff } from "../../lib/handoff.ts";
import { mailtoSubject } from "../../lib/handoff.ts";
import { AppHeader, SHELL, SHORT, type Props } from "./shared.tsx";
import { BTN_CHOSEN, BTN_OTHER, BTN_SUGGESTED } from "./flag-box.tsx";
import { BACK_PATH_600, BAR_PATHS, MS_VIEWBOX } from "./icons.ts";
import { CLOSE_BTN } from "./queue.tsx";
import { useSheetMotion } from "./sheet-motion.ts";

/** Every word the handoff's screens say (the email's own words are lib/handoff.ts's). */
export const HANDOFF_WORDS = {
  pill: "Handoff",
  sheetTitle: "Handoff to counsel",
  back: "Back to the review",
  close: "Close",
  copy: "Copy",
  copied: "Copied",
  copySubject: "Copy the subject",
  subjectCopied: "Subject copied",
  openEmail: "Open in email",
  copiedBody: "Copied the body. The subject has its own Copy, above the email.",
  emailed: "The subject is filled in and the body is copied: paste it into the email.",
  subject: "Subject",
  preview: "What counsel gets",
  email: "The email",
  summary: { items: "For counsel", handled: "You'll handle", dismissed: "You dismissed", request: "To request", counted: "Counted only" },
} as const;

/** The handoff and its open state, held by the review screen (review-screen.tsx) for the pill, the page and the sheet. */
export interface HandoffState {
  h: Handoff;
  open: boolean;
  setOpen: (o: boolean) => void;
  /** The pill, so focus can return to it when the page or the sheet closes. */
  pill: React.RefObject<HTMLButtonElement | null>;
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

/** The header's pill: a collapsed note's look (margin.tsx), "Handoff" and the number of items for counsel. On a phone it
 *  keeps the fine pill's height and reaches 44px on touch through ::before, as the contract picker does there. */
const PILL =
  "relative flex h-(--pill-h) max-md:h-(--pill-h-fine) shrink-0 cursor-pointer items-center gap-2 rounded-full border border-card-edge bg-surface px-2.5 whitespace-nowrap text-ink transition-[border-color,background-color] duration-150 ease-out hover:border-line-2 active:bg-sunken max-md:pointer-coarse:before:absolute max-md:pointer-coarse:before:inset-x-0 max-md:pointer-coarse:before:-inset-y-[5px]";

export function HandoffPill() {
  const s = useContext(HandoffContext);
  if (!s) return null;
  return (
    <button ref={s.pill} type="button" data-handoff-pill aria-expanded={s.open} onClick={() => s.setOpen(!s.open)} className={PILL}>
      <span className="font-medium">{HANDOFF_WORDS.pill}</span>
      <span className="text-muted tabular-nums">{s.h.tally.items}</span>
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

const H = { note: "h-9 px-3 pointer-coarse:h-11", card: "h-11 px-3" } as const;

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

function SubjectCopy({ h }: { h: Handoff }) {
  const [done, setDone] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <button
      type="button"
      aria-label={done ? HANDOFF_WORDS.subjectCopied : HANDOFF_WORDS.copySubject}
      onClick={async () => {
        await writeClipboard(h.subject);
        setDone(true);
        clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setDone(false), 2000);
      }}
      className={`${done ? BTN_CHOSEN : BTN_OTHER} h-8 shrink-0 px-3 type-small pointer-coarse:h-11`}
    >
      {done ? HANDOFF_WORDS.copied : HANDOFF_WORDS.copy}
    </button>
  );
}

/** Exactly what counsel gets: the subject, with its own Copy, then the plain-text body, on the inset ground, at most
 *  --handoff-measure wide. */
export function HandoffPreview({ h }: { h: Handoff }) {
  return (
    <figure aria-label={HANDOFF_WORDS.preview} className="m-0 max-w-[calc(var(--handoff-measure)+2rem+2px)] rounded-note border border-card-edge bg-inset">
      <div className="flex items-start gap-3 border-b border-line px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="type-eyebrow text-faint">{HANDOFF_WORDS.subject}</p>
          <p className="mt-1 font-medium text-ink [overflow-wrap:anywhere]">{h.subject}</p>
        </div>
        <SubjectCopy h={h} />
      </div>
      <div className="px-4 py-4 leading-(--box-leading) whitespace-pre-wrap text-ink [overflow-wrap:anywhere]">{h.body}</div>
    </figure>
  );
}

/** What's in the handoff, counted: the page's summary. No divider above the first row (Adi, Dec 15). */
export function HandoffSummary({ h }: { h: Handoff }) {
  const w = HANDOFF_WORDS.summary;
  const rows: [string, number][] = [
    [w.items, h.items.length],
    [w.handled, h.handled.length],
    [w.dismissed, h.dismissed.length],
    [w.request, h.toRequest.length],
    [w.counted, h.notListed.passed + h.notListed.preferredDismissed + h.notListed.preferredHandled],
  ];
  return (
    <dl className="divide-y divide-line border-b border-line">
      {rows.map(([k, n]) => (
        <div key={k} className="flex items-baseline justify-between gap-4 py-2 first:pt-0">
          <dt className="text-ink-2">{k}</dt>
          <dd className="font-medium tabular-nums text-ink">{n}</dd>
        </div>
      ))}
    </dl>
  );
}

// ---------- From 768: the page ----------

/** The back button: icon only, a pill's height and round, arrow_back at weight 600 and the switch's icon size, like the
 *  header's icon buttons. */
const BACK_BTN =
  "grid size-(--pill-h) cursor-pointer place-items-center rounded-full border border-card-edge bg-surface text-ink-2 transition-[border-color,background-color,color] duration-150 ease-out hover:border-line-2 hover:text-ink active:bg-sunken";

export function HandoffPage({ sample, samples }: Pick<Props, "sample" | "samples">) {
  const s = useContext(HandoffContext);
  const back = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => s?.setOpen(false), [s]);
  useEffect(() => back.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [close]);
  if (!s) return null;
  const { h } = s;
  return (
    <div className={SHELL}>
      {/* The same scroller and header as Margin's. It always scrolls (overflow-y: scroll), as Margin's long contract
          does, so a short email keeps the header where the review had it where scrollbars take room. */}
      <main className="min-h-0 flex-1 overflow-y-scroll overscroll-contain">
        <AppHeader sample={sample} samples={samples} layout="margin" />
        <div className="mx-auto grid max-w-[calc(var(--handoff-summary-xl)+var(--handoff-gap)+var(--handoff-measure)+2rem+2px)] grid-cols-[var(--handoff-summary)_minmax(0,1fr)] gap-x-(--handoff-gap) px-6 pb-16 xl:grid-cols-[var(--handoff-summary-xl)_minmax(0,1fr)]">
          <aside className="sticky top-[calc(var(--header-pad-top)+var(--header-h)+1rem)] space-y-5 self-start pt-6">
            <button ref={back} type="button" aria-label={HANDOFF_WORDS.back} onClick={close} className={BACK_BTN}>
              <svg aria-hidden viewBox={MS_VIEWBOX} fill="currentColor" className="size-(--switch-icon)">
                <path d={BACK_PATH_600} />
              </svg>
            </button>
            {/* The contract, as the sidebar names it (its company, then its title), at a page title's size. */}
            <div>
              <h1 className="type-heading-lg text-ink">{SHORT[sample.id] ?? sample.vendor}</h1>
              <p className="mt-1 text-muted">{sample.documents[0]?.title}</p>
            </div>
            <HandoffSummary h={h} />
            <HandoffActions h={h} size="note" />
          </aside>
          <section aria-label={HANDOFF_WORDS.email} className="pt-6">
            <HandoffPreview h={h} />
          </section>
        </div>
      </main>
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
      aria-label={HANDOFF_WORDS.sheetTitle}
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
        <div className="relative flex h-14 flex-none items-center justify-between pl-4 pr-3">
          <h2 className="type-heading text-ink">{HANDOFF_WORDS.sheetTitle}</h2>
          <button ref={closeBtn} type="button" aria-label={HANDOFF_WORDS.close} onClick={() => setOpen(false)} className={CLOSE_BTN}>
            <svg aria-hidden viewBox={MS_VIEWBOX} fill="currentColor" className="size-(--bar-icon)">
              <path d={BAR_PATHS.close} />
            </svg>
          </button>
        </div>
        <div ref={body} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <div className="space-y-4">
            <HandoffTally h={h} />
            <HandoffActions h={h} size="card" />
            <HandoffAttach h={h} />
            <HandoffPreview h={h} />
          </div>
        </div>
      </div>
    </aside>
  );
}
