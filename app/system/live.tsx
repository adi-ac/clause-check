"use client";
// /system's live pieces: the real components, rendered with a saved run, in light and dark side by side (the .ds-light
// and .ds-dark scopes, generated from app/globals.css by lib/system/source.ts), and the real review screen in frames at
// each breakpoint where a component only exists there (the phone's note, bottom bar and sheet; the tablet header).
// Nothing here restyles a component: what shows is what the app draws.

import { useEffect, useMemo, useRef, useState } from "react";
import type { RuleResult } from "../../lib/pipeline/types.ts";
import {
  Chevron, Linked, Lockup, QuoteCheck, StateIcon, ClauseText, DECISION_LABEL, DISMISS_REASONS, MARGIN_GRID, NOTES_CELL, PHONE_SHELL, SHELL, SIDE_CELL,
  STATE_INK, stateKind, useReview, type Props, type SampleProps, type StateKind,
} from "../review/shared.tsx";
import { BOX_WORDS, ROW_LABELS } from "../review/flag-box.tsx";
import { ThemeSwitch } from "../review/theme-switch.tsx";
import { ContractPicker } from "../review/contract-picker.tsx";
import { FlagBox } from "../review/flag-box.tsx";
import { Note } from "../review/margin.tsx";
import { ContractDocument } from "../review/contract-document.tsx";
import { buildHandoff } from "../../lib/handoff.ts";
import { CLOSE_ROUND, CopyTip, HANDOFF_WORDS, HandoffContext, HandoffDialogCard, HandoffPill, HandoffSheetInside } from "../review/handoff.tsx";
import { CLOSE_BTN } from "../review/queue.tsx";
import { BAR_PATHS, MS_VIEWBOX } from "../review/icons.ts";

type Theme = "light" | "dark";

/** The page's own header: the lockup, the page's name and the app's theme switch (the real one: it sets the theme
 *  for this page and for the app). */
export function SystemHeader() {
  return (
    <header className="app-bar sticky top-0 z-30 pt-(--header-pad-top) max-md:bg-page">
      <div className="mx-auto flex h-(--header-h) max-w-[1240px] items-center justify-between gap-4 px-6">
        <Lockup />
        <ThemeSwitch />
      </div>
    </header>
  );
}

// ---------- Rules from the saved run ----------

function pick(sample: SampleProps, want: StateKind | "flag-handle" | "flag-counsel") {
  const rs = sample.run.results;
  if (want === "flag-handle") return rs.find((r) => r.state === "flagged" && r.suggestedRoute === "handle")!;
  if (want === "flag-counsel") return rs.find((r) => r.state === "flagged" && r.suggestedRoute === "counsel")!;
  return rs.find((r) => stateKind(r) === want)!;
}

/** A failed quote, constructed for the demo: no saved run has one. A real flagged rule with its quote marked as the
 *  quote check marks a failure, and the label the pipeline gives it (lib/pipeline/run.ts: "Needs your judgment"). */
function failed(r: RuleResult): RuleResult {
  return {
    ...r,
    label: "Needs your judgment",
    suggestedRoute: "counsel",
    quotes: r.quotes.map((q, i) => (i === 0 ? { ...q, check: "unverified" as const, failure: "the words differ from the clause" } : q)),
  } as RuleResult;
}

export type BoxState = "suggested-handle" | "suggested-counsel" | "decided" | "overridden" | "dismissing" | "dismissed" | "passed" | "depends" | "notfound" | "failed";

/** One rule's open box (Margin's note), in a given state, from its own review so states don't leak between demos. */
export function BoxDemo({ data, state }: { data: Pick<Props, "sample" | "playbook">; state: BoxState }) {
  const review = useReview(data.sample);
  const r0 =
    state === "passed" ? pick(data.sample, "pass")
    : state === "depends" ? pick(data.sample, "depends")
    : state === "notfound" ? pick(data.sample, "notfound")
    : state === "suggested-counsel" || state === "failed" ? pick(data.sample, "flag-counsel")
    : pick(data.sample, "flag-handle");
  const r = state === "failed" ? failed(r0) : r0;
  const i = review.items.findIndex((x) => x.ruleId === r0.ruleId);
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    review.select(i);
    if (state === "decided") review.decide(r.ruleId, { kind: r.suggestedRoute ?? "handle" });
    if (state === "overridden") review.decide(r.ruleId, { kind: r.suggestedRoute === "counsel" ? "handle" : "counsel" });
    if (state === "dismissed") review.decide(r.ruleId, { kind: "dismiss", reason: "Acceptable for this vendor" });
    if (state === "dismissing") setTimeout(() => review.setDismissing(true));
  });
  return (
    <div className={`relative max-w-[352px] rounded-t-note-top border border-card-edge bg-surface px-(--note-pad-x) pt-(--note-pad-top) shadow-card [--color-line:var(--color-note-divider)] ${r.state === "passed" ? "rounded-b-note-top pb-(--note-pad-end)" : "rounded-b-note-bottom pb-(--note-pad-end-bar)"}`}>
      <FlagBox r={r} review={review} playbook={data.playbook} sample={data.sample} mode="note" />
    </div>
  );
}

/** Margin's notes column: every rule's note, collapsed, with one open. */
export function NotesDemo({ data, open }: { data: Pick<Props, "sample" | "playbook">; open: number }) {
  const review = useReview(data.sample);
  useEffect(() => {
    if (open >= 0) review.select(open);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="space-y-1.5">
      {review.items.slice(0, 4).map((x) => (
        <Note key={x.ruleId} r={x} review={review} playbook={data.playbook} sample={data.sample} />
      ))}
    </div>
  );
}

/** The four state icons, at the notes' weight (400) and the open box's (600), with the state's words. */
export function StatesDemo({ sample }: { sample: SampleProps }) {
  const kinds: { k: StateKind; words: string }[] = [
    { k: "flag", words: "Flagged" },
    { k: "notfound", words: "Not found" },
    { k: "pass", words: "Passed" },
    { k: "depends", words: "Partially Passed" },
  ];
  return (
    <div className="grid grid-cols-[auto_auto_1fr] items-center gap-x-4 gap-y-2">
      {kinds.map(({ k, words }) => {
        const r = pick(sample, k);
        return (
          <div key={k} className="contents">
            <StateIcon r={r} />
            <span className="inline-flex [--state-icon:var(--state-icon-box)]"><StateIcon r={r} weight={600} /></span>
            <span className={`font-medium ${STATE_INK[k]}`}>{words}</span>
          </div>
        );
      })}
    </div>
  );
}

export function ChevronDemo() {
  return (
    <div className="flex items-center gap-4">
      <Chevron up={false} /> <span className="text-muted">collapsed</span>
      <Chevron up /> <span className="text-muted">open</span>
    </div>
  );
}

/** The handoff's pieces on the Northwind sample with no decisions (every flag left as suggested), drawn as if "Send to
 *  counsel" were chosen: the header's pill, the dialog's card (from 768) and the inside of the phone's sheet. */
export function HandoffDemo({ data }: { data: Pick<Props, "sample" | "playbook"> }) {
  const pill = useRef<HTMLButtonElement | null>(null);
  const sheetClose = useRef<HTMLButtonElement | null>(null);
  const sheetBody = useRef<HTMLDivElement | null>(null);
  const h = useMemo(
    () => buildHandoff({ run: data.sample.run, documents: data.sample.documents, playbook: data.playbook, vendor: data.sample.vendor, decisions: {}, prepared: new Date(data.sample.run.ranAt) }),
    [data],
  );
  return (
    <HandoffContext.Provider value={{ h, open: false, setOpen: () => {}, sent: true, pill }}>
      <div className="space-y-5">
        <HandoffPill />
        {/* The dialog's card in place (from 768), its email scrolling under the glass header. */}
        <HandoffDialogCard h={h} onClose={() => {}} className="h-[480px] w-[min(100%,calc(var(--handoff-measure)+var(--handoff-dialog-x)*2))]" />
        {/* The inside of the phone's sheet (under 768), on the sheet's ground (excerpt), as production draws it. Positioned
            (relative), as the real sheet is (fixed): its glass header is absolute at its top, and without a positioned box
            here it escaped the overflow and drew at the top of /system, a dark band with the copy and Close circles beside
            the theme switch (Dec 18). */}
        <div className="relative flex h-[480px] max-w-[390px] flex-col overflow-hidden rounded-t-card bg-excerpt shadow-card">
          <HandoffSheetInside h={h} close={() => {}} closeRef={sheetClose} bodyRef={sheetBody} />
        </div>
      </div>
    </HandoffContext.Provider>
  );
}

/** The copy tip in both its states and both placements, from the real component held open (CopyTip's `preview`):
 *  the dialog's (CLOSE_ROUND buttons on the dialog's ground, --handoff-bar-pad around them) and the phone sheet's
 *  (CLOSE_BTN buttons in the sheet header's 56px row, on excerpt). Each copy button sits beside its Close, as there. */
export function CopyTipDemo() {
  const noCopy = async () => true;
  const close = (cls: string) => (
    <button type="button" tabIndex={-1} aria-hidden className={cls}>
      <svg aria-hidden viewBox={MS_VIEWBOX} fill="currentColor" className="size-(--bar-icon)">
        <path d={BAR_PATHS.close} />
      </svg>
    </button>
  );
  const states = [
    ["copied", HANDOFF_WORDS.copied],
    ["failed", HANDOFF_WORDS.copyFailed],
  ] as const;
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <div className="type-eyebrow text-faint">The dialog (768 and up)</div>
        <div className="grid grid-cols-2 gap-3">
          {states.map(([k, label]) => (
            <div key={k} className="space-y-1.5">
              <div className="type-small text-muted">{label}</div>
              <div className="flex justify-end gap-2 rounded-card border border-card-edge bg-surface p-(--handoff-bar-pad) pb-[calc(var(--handoff-bar-pad)+var(--tip-gap)+var(--tip-h))]">
                <CopyTip preview={k} copy={noCopy} />
                {close(CLOSE_ROUND)}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <div className="type-eyebrow text-faint">The phone sheet (under 768)</div>
        <div className="grid grid-cols-2 gap-3">
          {states.map(([k, label]) => (
            <div key={k} className="space-y-1.5">
              <div className="type-small text-muted">{label}</div>
              <div className="rounded-t-card bg-excerpt pb-[calc(var(--tip-gap)+var(--tip-h))] shadow-card">
                <div className="flex h-14 items-center justify-end gap-2 px-3">
                  <CopyTip preview={k} copy={noCopy} className={CLOSE_BTN} />
                  {close(CLOSE_BTN)}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function PickerDemo({ data }: { data: Pick<Props, "sample" | "samples"> }) {
  return <ContractPicker sample={data.sample} samples={data.samples} />;
}

export function QuoteChecks({ sample }: { sample: SampleProps }) {
  const q = pick(sample, "flag-handle").quotes[0];
  return (
    <div className="space-y-2">
      <div><QuoteCheck q={q} size="body" /></div>
      <div><QuoteCheck q={{ ...q, check: "unverified", failure: "the words differ from the clause" }} size="body" /></div>
    </div>
  );
}

/** The cited words in a clause: the open rule's quote (solid) and, where a rule cites more than one, the other
 *  (dotted). */
export function CitedDemo({ sample }: { sample: SampleProps }) {
  const r = pick(sample, "flag-handle");
  const q = r.quotes[0];
  const doc = sample.documents.find((d) => d.file === q.file)!;
  const clause = doc.clauses.find((c) => c.id === q.clauseId)!;
  const other: RuleResult = { ...r, quotes: r.quotes.map((x) => ({ ...x, role: "conflicting" as const })) } as RuleResult;
  return (
    <div className="space-y-4">
      <div>
        <div className="mb-1 type-eyebrow text-faint">The open rule&apos;s quote</div>
        <ClauseText clause={clause} file={doc.file} current={r} className="type-clause text-doc-text" />
      </div>
      <div>
        <div className="mb-1 type-eyebrow text-faint">Its other quotes (a conflicting document, the order of precedence)</div>
        <ClauseText clause={clause} file={doc.file} current={other} className="type-clause text-doc-text" />
      </div>
    </div>
  );
}

export function LinkDemo() {
  return (
    <p className="type-clause text-doc-text">
      <Linked text="Notices go to legal@northwind.example or as posted at https://northwind.example/legal." />
    </p>
  );
}

/** The contract document, as Margin and the phone's sheet draw it, in a window. */
export function DocDemo({ sample, cited }: { sample: SampleProps; cited: boolean }) {
  const r = cited ? pick(sample, "flag-handle") : undefined;
  return (
    <div className="max-h-[520px] overflow-y-auto overscroll-contain bg-doc-bg px-4 pb-6 [--color-hairline:var(--color-note-divider)]">
      <ContractDocument sample={sample} current={r} />
    </div>
  );
}

export function DecisionWords() {
  return <>{Object.values(DECISION_LABEL).join(" · ")}</>;
}

/** The layout's class strings, read from shared.tsx (client constants, so read here, not on the server). */
export function LayoutStrings() {
  return (
    <div className="divide-y divide-line rounded-note border border-card-edge bg-surface">
      {[["MARGIN_GRID", MARGIN_GRID], ["SIDE_CELL", SIDE_CELL], ["NOTES_CELL", NOTES_CELL], ["SHELL", SHELL], ["PHONE_SHELL", PHONE_SHELL]].map(([k, v]) => (
        <div key={k} className="grid gap-2 px-4 py-2 md:grid-cols-[150px_minmax(0,1fr)]">
          <code className="font-mono text-[12.5px] text-ink">{k}</code>
          <span className="break-all font-mono text-[12px] text-ink-2">{v}</span>
        </div>
      ))}
    </div>
  );
}

/** The app's fixed words, from the constants the components use (plus the pipeline's state labels, read on the
 *  server from lib/pipeline/run.ts). */
export function FixedWords({ pipeline }: { pipeline: string[] }) {
  const rows = [
    ["Decisions", Object.values(DECISION_LABEL).join(" · "), "DECISION_LABEL, shared.tsx"],
    ["Dismissal reasons", DISMISS_REASONS.join(" · "), "DISMISS_REASONS, shared.tsx"],
    ["Row labels", Object.values(ROW_LABELS).join(" · "), "ROW_LABELS, flag-box.tsx"],
    ["States (pipeline)", pipeline.join(" · "), "lib/pipeline/run.ts"],
    ["Passed, depending on a missing document", "Partially Passed", "DependsLabel, shared.tsx"],
    ["Box lines", Object.values(BOX_WORDS).map((w) => w.replace(/^ · /, "")).join(" · "), "BOX_WORDS, flag-box.tsx"],
    ["Quote check", "Matches the contract word for word · Not found word for word in §…", "QuoteCheck, shared.tsx"],
    ["Not found", "Searched all N clauses. None addresses this rule.", "notFoundLine, shared.tsx"],
  ];
  return (
    <div className="divide-y divide-line rounded-note border border-card-edge bg-surface">
      {rows.map((r) => (
        <div key={r[0]} className="grid gap-2 px-4 py-2 md:grid-cols-[200px_minmax(0,1fr)_200px]">
          <span className="font-medium text-ink">{r[0]}</span>
          <span className="text-ink">{r[1]}</span>
          <span className="type-small text-muted">{r[2]}</span>
        </div>
      ))}
    </div>
  );
}

// ---------- The real screen, in frames ----------

export type FrameAction = "none" | "drawer" | "drawer-scrolled" | "picker" | "decide" | "dismiss" | "open-note" | "menu" | "handoff";

/** The review screen at a given size, in a given theme, optionally after a few taps (open the sheet, the picker, a
 *  decision). Same origin, so the frame's theme is set on its <html> and held there (the app's switch would reset it
 *  to System on load). Scaled to fit its column (never up); not in the tab order. */
export function Frame({ w, h, theme, action = "none", run = "northwind", label }: { w: number; h: number; theme: Theme; action?: FrameAction; run?: string; scale?: number; label: string }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const src = useMemo(() => `/review?run=${run}`, [run]);
  const [ready, setReady] = useState(false);
  const [scale, setScale] = useState(0.4);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setScale(Math.min(1, el.clientWidth / w));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [w]);
  useEffect(() => {
    const f = ref.current;
    if (!f) return;
    let obs: MutationObserver | null = null;
    const onLoad = () => {
      const doc = f.contentDocument;
      if (!doc) return;
      const hold = () => {
        if (doc.documentElement.dataset.theme !== theme) doc.documentElement.dataset.theme = theme;
      };
      hold();
      obs = new MutationObserver(hold);
      obs.observe(doc.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
      const q = <T extends Element>(s: string) => doc.querySelector<T>(s);
      setTimeout(() => {
        const click = (s: string) => q<HTMLElement>(s)?.click();
        if (action === "drawer" || action === "drawer-scrolled") {
          click('nav[aria-label="Contract and rules"] button[aria-label="Full contract"]');
          if (action === "drawer-scrolled") setTimeout(() => { const b = q<HTMLElement>('aside[aria-label="Full contract"] > div.overflow-y-auto'); if (b) b.scrollTop = 900; }, 400);
        }
        if (action === "picker") click('nav[aria-label="Contract and rules"] button[aria-haspopup="listbox"]');
        if (action === "menu") click('header button[aria-haspopup="listbox"]');
        // The handoff opens once "Send to counsel" is chosen on a note (Dec 17): open notes until one offers it (Margin's
        // are collapsed; a phone's is open), choose it, then the entry that shows (the header's pill, or the bar's mail).
        if (action === "handoff") {
          const send = () => [...doc.querySelectorAll<HTMLButtonElement>("[data-note-bar] button")].find((b) => b.textContent === "Send to counsel");
          const notes = [...doc.querySelectorAll<HTMLElement>('[data-note] button[aria-expanded="false"]')];
          const tryNote = (i: number) => {
            const b = send();
            if (b) {
              b.click();
              setTimeout(() => [...doc.querySelectorAll<HTMLElement>("[data-handoff-entry]")].find((e) => e.offsetParent !== null)?.click(), 450);
            } else if (i < notes.length) {
              notes[i].click();
              setTimeout(() => tryNote(i + 1), 350);
            }
          };
          tryNote(0);
        }
        if (action === "decide") click('[data-note-bar] button[aria-pressed]');
        if (action === "dismiss") [...doc.querySelectorAll<HTMLButtonElement>("[data-note-bar] button")].find((b) => b.textContent === "Dismiss")?.click();
        if (action === "open-note") q<HTMLElement>('[data-note] button[aria-expanded="false"]')?.click();
        setTimeout(() => setReady(true), action === "handoff" ? 2200 : 250);
      }, 700);
    };
    f.addEventListener("load", onLoad);
    return () => {
      f.removeEventListener("load", onLoad);
      obs?.disconnect();
    };
  }, [theme, action]);
  return (
    <figure className="min-w-0" style={{ maxWidth: w }}>
      <div ref={box} className="w-full">
        <div className="overflow-hidden rounded-note border border-card-edge bg-page" style={{ height: h * scale }}>
          <iframe
            ref={ref}
            src={src}
            title={label}
            loading="lazy"
            tabIndex={-1}
            width={w}
            height={h}
            className={`origin-top-left border-0 transition-opacity duration-150 ${ready ? "opacity-100" : "opacity-0"}`}
            style={{ transform: `scale(${scale})` }}
          />
        </div>
      </div>
      <figcaption className="mt-2 type-small text-muted">{label}</figcaption>
    </figure>
  );
}
