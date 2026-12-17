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

- **Words:** `HANDOFF_WORDS`. For /proto pages only, never set by /review: `HandoffState.words` (pill, sheetTitle, count) tries other words for the pill, the phone sheet's title and the pill's spoken count; `pillIcon` another icon in place of the pill's icon and dot; `aboveEmail` something above the email in the phone's sheet and the dialog (set, it replaces the alert); `barContract` the phone bar's full-contract button; `copyButton` the dialog's copy button; `sheetInside` the inside of the phone's sheet. The phone bar's `ICON_BTN`, `CHEVRON_BTN` and `BarIcon` and the dialog's `CLOSE_ROUND` are exported for them.
- **Pill** (`HandoffPill`, `PILL`, `DOT`): the tablet contract picker's look, `inbox_text` (`HANDOFF_PATH`, filled, 400) in `picker-icon`, then "Email counsel". The number of items for counsel is in a dot on the icon's top-right corner: `--handoff-dot` 13px, its number `--handoff-dot-num` 9px, `page` on `handoff-dot`, ringed 2px in `surface`, and none when there are no items. A screen reader hears "Email counsel, N items". On a phone the label shows as at every width (at 390 it may push the theme switch past the edge: see the handoff record). From 1280 it sits left of the switch, from 768 to 1279 left of the picker, and on a phone between the lockup and the switch (the fine pill's height, 44px on touch through `::before`). One variant.
- **Dialog** (`HandoffDialog`, from 768): opens over the review, which stays where it was underneath and is `inert` while it shows.
  - The overlay (`.handoff-overlay`) is the page's ground at `--handoff-veil` (60%) over a `--handoff-blur` (8px) backdrop blur. A click on it closes the dialog.
  - The dialog (`HandoffDialogCard`, `.handoff-dialog`) is a card: `surface`, `card-edge`, `shadow-card`, `rounded-card`. It is at most `--handoff-measure` (72ch) plus its sides (`--handoff-dialog-x`, 24) wide, `--handoff-dialog-h` (80dvh) tall and centred, and never closer than `--handoff-dialog-y` (40) to the screen's top and bottom; a long email scrolls inside it (wheel, trackpad, touch, keys), never the review behind.
  - Its header is the glass bar (`.app-bar`) on the dialog's ground, over the email, with the dialog's top corners. On the left the subject ("Contract review: <contract>", `type-heading` in `ink`, `--handoff-subject-x` 22px from the dialog's edge, two lines at most, taking no pointer); on the right the copy button (`CopyRound`: `content_copy`, outlined, "Copy email"; it copies the body, its icon is `check` for 1.5s and "Email copied" is announced, polite) and Close, each in its own circle (`CLOSE_ROUND`: the phone bar's buttons' `bg-surface` and `shadow-seg`), both `--handoff-btn` across (36, 44 on touch) with `--handoff-bar-pad` (12) on every side, so Close is as far from the top as from the right.
  - Under it the email's body in the tool's text (14px at `--box-leading`, `ink`), from the header's measured height (`--handoff-bar-h`) plus `--doc-page-top`. No container, no Copy subject.
  - Focus goes to the email (keys scroll it) and stays inside the dialog; Escape and the overlay close it, and focus returns to the pill.
  - Motion: in over `--motion-handoff-in` (240ms) on `--ease-menu-in` from `--motion-handoff-scale` (0.97) and `--motion-handoff-rise` (8px) down; out over `--motion-handoff-out` (160ms) on `--ease-menu-out`; the overlay on the same frames. CSS transitions on `[data-open]`, so a close while it opens turns around. Reduce motion: opacity only, `--motion-handoff-fade-in` (150ms) and `--motion-handoff-fade-out` (100ms). While it closes it takes no clicks.
- **The email** (`buildHandoff`'s `body`, `lib/handoff.ts`): a short letter from Dana to counsel in the first person, plain text. "Hi,", a sentence on the check and how many points need counsel, then "What I need from you:" (each item numbered: title and tag, why it comes to counsel in plain words, said once; the contract's words; the rule; the standard fix), "What I'm handling:", "What I'll request from the vendor:", then one paragraph: what isn't listed, and the check (its date, the only date; the playbook; how many rules were flagged and how many Dana decided; what wasn't checked). No sign-off (her own signature covers it), no heading line, no leading spaces, never two blank lines in a row. Its words are fixed in the code, never the model's.
- **Sheet** (`HandoffSheet`, under 768, in Queue): the contract sheet's motion, corners and dimming; the page behind `inert`. It shows `HandoffTally`, `HandoffActions` with `HandoffSubjectCopy` under them, `HandoffAttach` and `HandoffPreview`. Focus goes to Close when it opens and back to the pill when it closes.
- **Alert** (`HandoffAlert`): above the email in the dialog (20px above its body) and in the phone's sheet, only while some notes have no decision of Dana's (`tally.leftAsSuggested`): `info` (outlined, `--alert-icon` 18px, its middle on the first line's) in `info`, the words (`HANDOFF_WORDS.alert`) in `ink` at `--box-leading`, on `info-bg` with a 1px `info-edge`, `rounded-alert` (14px), 12px around (14 on the right). One variant.
- **Actions** (the dialog has only its copy button; the sheet has Copy and Open in email):
  - In the phone's sheet Copy is the step's one recommended action (`BTN_SUGGESTED`, then `BTN_CHOSEN` "Copied" for a moment) and takes the body only.
  - Open in email (`BTN_OTHER`) fills in the subject and copies the body.
  - Copy subject (`HandoffSubjectCopy`, `BTN_OTHER`, full width under them, the phone's sheet only) takes the email's subject line, which is the full sentence whatever the title shows.
  - Never another action, and never a send: ClauseCheck sends no mail.

## Adding a component

Build it from roles only, put it in `app/review/`, add it to this file with its variants, and add a live specimen to `/system` (`app/system/page.tsx`, `live.tsx`).
