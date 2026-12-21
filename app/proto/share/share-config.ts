// Prototype only (/proto/share, Dec 20): what the Tune card sets and the frame draws, shared by both. Never merged to
// main: delete app/proto/share before the next merge of refine (its code stays in its commit).

import type { Layout } from "./rework.ts";

export type FrameTheme = "light" | "dark";
export interface ShareConfig {
  /** How Northwind's top is reworked (rework.ts): the term first, as one clause or two. */
  layout: Layout;
  /** The open rule: a flagged or passed rule. */
  rule: string;
  /** Show the not-found notes beside the parties line (hidden at first, so nothing stacks above the open note). */
  notFound: boolean;
  /** The open note's suggested decision shown as chosen. */
  chosen: boolean;
  theme: FrameTheme;
}

export const START: ShareConfig = { layout: "merged", rule: "r1", notFound: false, chosen: false, theme: "light" };

export function readConfig(raw: string | null): ShareConfig {
  try {
    const o = raw ? JSON.parse(raw) : {};
    return {
      layout: o.layout === "split" ? "split" : "merged",
      rule: typeof o.rule === "string" ? o.rule : START.rule,
      notFound: typeof o.notFound === "boolean" ? o.notFound : START.notFound,
      chosen: typeof o.chosen === "boolean" ? o.chosen : START.chosen,
      theme: o.theme === "dark" ? "dark" : "light",
    };
  } catch {
    return START;
  }
}

/** What the frame reports to the page around it, each time it changes: the open note's edges in the frame's viewport. */
export interface ShareMeasure {
  w: number;
  h: number;
  open: string | null;
  top: number | null;
  bottom: number | null;
  /** The open rule's underline: which line of its clause's text it starts on (1 is the first), whether the open
   *  note's title sits on that line (its first line's middle within 1px of the underlined line's), and whether the
   *  contract is in the kit's Drummond (else the fallback, and the line breaks differ). */
  quoteLine?: number | null;
  titleOnLine?: boolean | null;
  drummond?: boolean;
  /** Set by the page around the frame: the page scale the frame was laid out at. */
  scale?: number;
}

export type FrameMessage =
  | { type: "share-ready" }
  | { type: "share-rule"; rule: string }
  | { type: "share-measure"; m: ShareMeasure }
  | { type: "share-escape" };
export type PageMessage = { type: "share-config"; config: ShareConfig };
