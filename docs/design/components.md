# Components

Every component lives in `app/review/`. Variants are closed: what isn't listed doesn't exist. To change how one looks, change the component (and, if it's a value, its role), never a copy. `/system#components` renders each one live in both themes, with its states read from its class string.

## Lockup (`Lockup`, `BrandMark` in `shared.tsx`)

The header's left edge on every screen. It links home. Use `BrandMark` alone only for an icon (the favicon is the same drawing). One variant. The mark is `text-brand`; the wordmark `type-wordmark` in `ink`. Never the wordmark in the orange (3.34:1 is a graphic's contrast).

## Header (`AppHeader` in `shared.tsx`)

One per view: `layout="margin"` (glass, sticky, on Margin's grid) or `layout="queue"` (phone: the page's ground, no glass). Holds the lockup, the handoff's pill and the theme switch, and from 768 to 1279 the contract picker (the pill left of it). Nothing else goes in it.

## Theme switch (`ThemeSwitch`)

The only theme control: System, Light, Dark, as a radio group. One variant; it sizes itself per width. Never add a second theme control or a `dark:` toggle. The chosen option is a pill layer (`bg-seg-on shadow-seg`, `shadow-seg-tab` on tablet) with a copy of the icons in `ink` clipped to it, both aria-hidden over the real radio buttons, which draw no ground and keep the radiogroup; a click glides them (the Motion roles; content-and-access.md). No tooltips (gone Dec 14).

## Contract picker (`ContractPicker`)

Changes contracts where there's no sidebar. Variants: `place="header"` (768 to 1279: a note's pill with the blue description icon and a chevron; menu below) and `place="bar"` (under 768: 44px, unfold_more/unfold_less; menu upward, as wide as the note). In both menus the chosen contract's company is `font-menu-chosen` (570), the others `font-medium`. Both menus open with the sidebar's "Contracts" heading (`CONTRACTS_HEADING`, `type-eyebrow` in `faint`) as an overline over their rows, in line with the rows' text, 8px under the menu's padding and 8px above the first row, naming the listbox. From 1280 use `ContractsNav` (the sidebar), not the picker. Both menus grow from the trigger and leave inside their frame (`menuMotion`; the Motion roles). `preview` is for /proto pages only (the menu held open, no focus, rows that don't load a contract); never pass it in the app.

```tsx
// Correct (queue.tsx)
<ContractPicker sample={sample} samples={samples} place="bar" />
// Incorrect: a native select, or a third place
<select onChange={...}>…</select>
<ContractPicker place="sidebar" … />
```

## Note (`Note` in `margin.tsx`)

One per rule in Margin's notes column. Collapsed: a pill (`h-(--pill-h) rounded-full border-card-edge`) with `StateIcon`, the title and `Chevron`. Open: the flag box in a raised card (`shadow-card`; corners `rounded-t-note-top` 18px and `rounded-b-note-bottom` 24px over the decision buttons, `rounded-b-note-top` 18px for a Passed note, which has none). One open at a time; none at first. Opening and closing unfold (`note-motion.ts`, installed by Margin on the notes' column; the Motion roles): don't animate a note anywhere else. On a phone the note is the whole screen (`FlagBox mode="card"` in `queue.tsx`), not a `Note`.

## Flag box (`FlagBox` in `flag-box.tsx`)

What the app says about a rule. Variants: `mode="note"` (Margin's open note) and `mode="card"` (the phone note). Rows, in this order, each only when it has something: Contract (Margin only), Finding, Rule, Depends on, Impact, Counter (flags only), then Suggestion (a flag with no decision), Decision (passed) or the decided line. Labels from `ROW_LABELS`. Never add a row, reorder them, or add a confidence row (Adi removed it on Dec 8).

## Decision buttons (inside `FlagBox`)

Always three, always in `DECISION_LABEL` order: Send to counsel, I'll handle it, Dismiss.

```
Has the reader decided this flag?
 ├── Yes → the chosen one is BTN_CHOSEN (filled); the others BTN_OTHER; the decided line shows with Undo
 └── No → the pipeline's suggestedRoute is BTN_SUGGESTED (outlined on a tint); the others BTN_OTHER
```

Every look (suggested, chosen, other) is built on `BTN`, which carries the hand cursor (`cursor-pointer`) on hover. Exactly one suggested button, ever. Never style a button by hand: there is no "primary" outside the suggestion. Dismiss opens the three `DISMISS_REASONS` and Cancel; a dismissal without a reason doesn't exist. The reasons (`DismissReasons`) sit `--dismiss-question-gap` (14.5px) under the question `--dismiss-gap` (10px) apart, with Cancel `--dismiss-cancel-gap` (7px) under the last; each is a pill stroked in `btn-border-note` (`btn-border-hover` on hover, `sunken` pressed) with its label centred, at the decision buttons' height; Cancel is muted text centred across the box, never a pill.

## State icon (`StateIcon`)

A rule's state, filled Material Symbols Rounded, in its icon role. `weight={600}` only in the open box (`BoxIcon`); 400 everywhere else. Always beside its word, except on a collapsed note where the title follows. A failed quote draws the flag.

## Contract document (`ContractDocument` in `contract-document.tsx`)

The contract as a document, in Margin and in the phone's sheet. Pass `current` to underline the open rule's quotes (Margin); pass nothing for the contract as it is (the sheet). Never draw a clause another way: the two places must not drift.

## Clause text, links, cited words (`ClauseText`, `Linked`, `markClass`)

`ClauseText` draws one clause with its paragraphs and the open rule's quotes: the primary quote `cite-primary` (solid), the others `cite-other` (dotted). URLs and emails become `doc-link` through `Linked`. Never highlight cited words with a fill.

## Quote check (`QuoteCheck`)

`size="body"` in a box row, `"small"` elsewhere. A verified quote needs no words in the phone's box; a failed one always shows.

## Phone pieces (`queue.tsx`)

- Bottom bar: the full-contract button (`ICON_BTN`), the picker (`place="bar"`), previous and next in one pill (`CHEVRON_BTN` halves). All 44px, round, on no ground. The chevrons disable at the ends; they never wrap.
- Contract sheet: from the bottom, top corners `rounded-t-card`, ground `excerpt`, header `.app-bar` with the close button (`CLOSE_BTN`, 40px). It dims the page with its own spread shadow (`--color-scrim`), never a fixed scrim element (Safari 26 keeps a fixed element's color in the status bar). The page behind is `inert`.

## Handoff (`handoff.tsx`)

The handoff to counsel, built from Dana's decisions by `buildHandoff` (`lib/handoff.ts`), held by `review-screen.tsx` (`HandoffContext`).

- **Pill** (`HandoffPill`, `PILL`, `DOT`): the tablet contract picker's look, `inbox_text` (`HANDOFF_PATH`, filled, 400) in `picker-icon`, then "Handoff". The number of items for counsel is in a dot on the icon's top-right corner: `--handoff-dot` 13px, its number `--handoff-dot-num` 9px, `page` on `handoff-dot`, ringed 2px in `surface`, and none when there are no items. A screen reader hears ", N items for counsel". From 1280 it sits left of the switch, from 768 to 1279 left of the picker, and on a phone between the lockup and the switch (the fine pill's height, 44px on touch through `::before`). One variant.
- **Page** (`HandoffPage`, from 768): takes the review's place under the review's own header, which doesn't move. The review stays mounted and hidden, so back (the `arrow_back` button, `BACK_BTN`, "Back to the review", or Escape) returns to it as it was.
  - The page is aligned with the review on Margin's grid: from 1280 the summary column is the sidebar's cell (`SIDE_CELL`, under the lockup), and from 768 to 1279 it sits at the grid's left edge, `--handoff-summary` wide. The email starts at the contract column's left edge (from 768 to 1279, `--handoff-gap` after the summary) and is at most `--handoff-measure` wide. Both start `--doc-page-top` under the header, where the review's Contracts heading and the contract's title start.
  - The summary column holds the back button (`BACK_BTN`: the phone bar's buttons' `bg-surface` and `shadow-seg`, no visible border), the company (`type-heading-lg`) with the contract's title under it, `HandoffSummary` (no divider above its first row), `HandoffActions` and `HandoffSubjectCopy`.
  - `HandoffPreview` holds the subject as a title (`type-title`, `doc-ink`: "Contract review: <contract>"), then the body, on `inset` with the card edge, in Acumin. It has no Copy of its own.
  - No overline, no count lines, no attaching line.
- **Sheet** (`HandoffSheet`, under 768, in Queue): the contract sheet's motion, corners and dimming; the page behind `inert`. It shows `HandoffTally`, `HandoffActions` with `HandoffSubjectCopy` under them, `HandoffAttach` and `HandoffPreview`. Focus goes to Close when it opens and back to the pill when it closes.
- **Actions:**
  - Copy is the step's one recommended action (`BTN_SUGGESTED`, then `BTN_CHOSEN` "Copied" for a moment) and takes the body only.
  - Open in email (`BTN_OTHER`) fills in the subject and copies the body.
  - Copy subject (`HandoffSubjectCopy`, `BTN_OTHER`, full width under them) takes the email's subject line, which is the full sentence whatever the title shows.
  - Never another action, and never a send: ClauseCheck sends no mail.

## Adding a component

Build it from roles only, put it in `app/review/`, add it to this file with its variants, and add a live specimen to `/system` (`app/system/page.tsx`, `live.tsx`).
