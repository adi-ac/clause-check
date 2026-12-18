# Components

Every component lives in `app/review/`. Variants are closed: what isn't listed doesn't exist. To change how one looks, change the component (and, if it's a value, its role), never a copy. `/system#components` renders each one live in both themes, with its states read from its class string.

## Lockup (`Lockup`, `BrandMark` in `shared.tsx`)

The header's left edge on every screen. It links home. Use `BrandMark` alone only for an icon (the favicon is the same drawing). One variant. The mark is `text-brand`; the wordmark `type-wordmark` in `ink`. Never the wordmark in the orange (3.34:1 is a graphic's contrast).

## Header (`AppHeader` in `shared.tsx`)

One per view: `layout="margin"` (glass, sticky, on Margin's grid) or `layout="queue"` (phone: the page's ground, no glass). Holds the lockup, the handoff's pill and the theme switch, and from 768 to 1279 the contract picker (the pill left of it). Nothing else goes in it.

## Theme switch (`ThemeSwitch`)

Which option shows as chosen comes from `<html>` (`--theme-at`, set by `data-theme`), not from React's state, so it's right from the first paint (Dec 18). The only theme control: System, Light, Dark, as a radio group. One variant; it sizes itself per width. Never add a second theme control or a `dark:` toggle. The chosen option is a pill layer (`bg-seg-on shadow-seg`, `shadow-seg-tab` on tablet) with a copy of the icons in `ink` clipped to it, both aria-hidden over the real radio buttons, which draw no ground and keep the radiogroup; a click glides them (the Motion roles; content-and-access.md). No tooltips (gone Dec 14).

## Contract picker (`ContractPicker`)

Changes contracts where there's no sidebar. Variants: `place="header"` (768 to 1279: a note's pill with the blue description icon and a chevron; menu below) and `place="bar"` (under 768: 44px, unfold_more/unfold_less; menu upward, as wide as the note). In both menus the chosen contract's company is `font-menu-chosen` (570), the others `font-medium`. Both menus open with the sidebar's "Contracts" heading (`CONTRACTS_HEADING`, `type-eyebrow` in `faint`) as an overline over their rows, in line with the rows' text, 8px under the menu's padding and 8px above the first row, naming the listbox. From 1280 use `ContractsNav` (the sidebar), not the picker. The picker and the sidebar list the four samples and nothing else: a check run from `/run` is never listed ("Your checks" went on Dec 18). On a check's own page (`/review?run=u-…`) no row is chosen, the pill names the check, and the sidebar has no selected contract. Both menus grow from the trigger and leave inside their frame (`menuMotion`; the Motion roles). `preview` is for /proto pages only (the menu held open, no focus, rows that don't load a contract); never pass it in the app.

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
 ├── Yes → the chosen one is BTN_CHOSEN (filled), and clicking it again clears the decision; the others BTN_OTHER. No line records the decision above the buttons (Dec 17)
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

The handoff to counsel, built from the review's decisions by `buildHandoff` (`lib/handoff.ts`), held by `review-screen.tsx` (`HandoffContext`, with `sent`: whether "Send to counsel" is chosen on any note).

- **Words:** `HANDOFF_WORDS`. For /proto pages only, never set by /review: `HandoffState.words` (pill, sheetTitle, count); `pillIcon` another icon in place of the pill's; `aboveEmail` something above the email in the phone's sheet and the dialog (set, it replaces the alert); `barContract` the phone bar's contract button and its container; `copyButton` the dialog's copy button; `sheetInside` the inside of the phone's sheet. `ICON_BTN`, `CHEVRON_BTN`, `BarIcon`, `CLOSE_ROUND`, `CopyTip`, `HandoffSheetInside` and `writeClipboard` are exported for them and /system.
- **Entry:** it appears only once "Send to counsel" is chosen on a note, and goes when the last one is undone. Its name is "Counsel Brief, N items" (`entryName`).
  - **Pill** (`HandoffPill`, `PILL`, 768 and up): the tablet contract picker's look; `ballot` (`BALLOT_PATH_600`, filled, 600, like the note box's state icons, `--state-icon-box`) in `picker-icon`, then "Counsel Brief", the picker's 11px on its left and `--handoff-pill-pad-right` (15.5px) on its right. No count dot. From 1280 it sits left of the switch, from 768 to 1279 left of the picker. While nothing is sent it keeps its place, invisible and out of reach (`.handoff-pill`), so the picker and the switch never move; it fades in from `--motion-pill-scale` (0.95) at its right edge over `--motion-pill-in` (200ms) on `--ease-menu-in` and leaves over `--motion-pill-out` (140ms) ease-out; a fade under Reduce motion. Phones have no pill. One variant.
  - **The phone bar's brief button** (`BarContract`, `queue.tsx`): the contract button's container (the chevron pill's look) widens from one `--bar-h` to 91px (`--bar-h` plus `--bar-brief-w`, 47px; Adi's pick, Dec 17, /proto/handoff11; 88 before) to hold `ballot` (`BALLOT_PATH`, outlined, 400, `--bar-icon`, like the description icon), which opens the sheet. Ballot's button is 47px, its tap area too: the icon sits where it did in a 44px button, 12.5px in, with `--bar-brief-pad-right` (15.5px) to its right, and its press circle is centred on the icon (`.bar-contract .bar-brief`). The widening (`.bar-contract`: over `--motion-bar-in` 260ms on `--ease-unfold`, the icon fading up from 0.9 `--motion-bar-icon-delay` 60ms behind; back shorter; Reduce motion, the width jumps and the icon fades). It sits alone in the bar's left track, so the picker and chevrons never move. Hidden, the brief half is `inert`.
- **Dialog** (`HandoffDialog`, from 768): opens over the review, which stays where it was underneath and is `inert` while it shows.
  - The overlay (`.handoff-overlay`) is the page's ground at `--handoff-veil` (60%) over a `--handoff-blur` (8px) backdrop blur. A click on it closes the dialog.
  - The dialog (`HandoffDialogCard`, `.handoff-dialog`) is a card: `surface`, `card-edge`, `shadow-card`, `rounded-card`. It is at most `--handoff-measure` (72ch) plus its sides (`--handoff-dialog-x`, 24) wide, `--handoff-dialog-h` (80dvh) tall and centred, and never closer than `--handoff-dialog-y` (40) to the screen's top and bottom; a long email scrolls inside it (wheel, trackpad, touch, keys), never the review behind.
  - Its header is the glass bar (`.app-bar`) on the dialog's ground, over the email, with the dialog's top corners. On the left the subject ("Contract review: <contract>", `type-heading` in `ink`, `--handoff-subject-x` 22px from the dialog's edge, two lines at most, taking no pointer); on the right the copy button and Close, each in its own circle (`CLOSE_ROUND`: their own ground `dialog-btn`, white in light and 0.285 in dark, lighter than the dialog's 0.219, and the phone bar's buttons' `shadow-seg`, its white-10% inward stroke in dark; the icon `ink-2`, `ink` on hover; hover on `dialog-btn-hover` and pressed on `dialog-btn-press`: 0.32 and 0.30 in dark, white and `sunken`'s gray in light; the app's focus ring), both `--handoff-btn` across (36, 44 on touch) with `--handoff-bar-pad` (12) on every side, so Close is as far from the top as from the right.
  - **Copy button** (`CopyTip`): `content_copy` (outlined), which never changes. A click copies the body and shows "Copied" under it (`.copy-tip`, words only, `decided-bg` and `decided-fg`, `--tip-h` 28px, `--radius-tip` 8px, `--tip-size` 12.5px at 500) for `--tip-hold` (1.2s), or "Couldn’t copy" when nothing reached the clipboard (`writeClipboard` returns whether it worked), on its own red (`tip-error-bg`, `tip-error-fg`, `.copy-tip[data-failed]`); no hover tooltip. "Email copied" or "Couldn’t copy" is announced (polite). `preview` ("copied" or "failed", /system only) holds the tip open in that state and copies nothing; /system#copy-tip draws both states in the dialog's and the sheet's placement, in light and dark (`CopyTipDemo`).
  - Then the alert while notes are undecided, then the email's body in the tool's text (14px at `--box-leading`, `ink`), from the header's measured height (`--handoff-bar-h`) plus `--handoff-body-top` (`--doc-page-top`, 32px). No container.
  - The email shows no scrollbar (`[scrollbar-width:none]` and the WebKit pseudo-element, as the phone's note and sheet; Adi, Dec 17); it scrolls by wheel, trackpad, touch and keys all the same.
  - Focus goes to the email (keys scroll it) and stays inside the dialog; Escape and the overlay close it, and focus returns to the entry that shows (`[data-handoff-entry]`).
  - Motion: in over `--motion-handoff-in` (240ms) on `--ease-menu-in` from `--motion-handoff-scale` (0.97) and `--motion-handoff-rise` (8px) down; out over `--motion-handoff-out` (160ms) on `--ease-menu-out`; the overlay on the same frames. CSS transitions on `[data-open]`, so a close while it opens turns around. Reduce motion: opacity only, `--motion-handoff-fade-in` (150ms) and `--motion-handoff-fade-out` (100ms). While it closes it takes no clicks.
- **The email** (`buildHandoff`'s `body`, `lib/handoff.ts`): a memo that reads as a brief, not an email (Adi's pick B, Dec 17, /proto/handoff10; headed sections and a letter before), plain text. A header block (`Contract review:` (never a scheme-shaped first word, Dec 18), `Playbook:`, `Checked:` with the check's date, the only date, `For counsel: N`), then each issue numbered with its title and tag, the contract's words (`§8.1: “…”`, the order-of-precedence clause marked), why it needs counsel in plain words, said once, `Rule:` and `Standard fix:`; then "Handled without counsel" (each line "chosen in review" or "left as suggested", a dismissal "dismissed in review, reason: …", and why ClauseCheck had suggested counsel where review overrode it), "To request from the vendor", `Not listed: …`, and one line on how the flags were decided ("ClauseCheck flagged 7: 3 decisions made in review, 4 left as suggested.") and what wasn't checked. A section with nothing in it is left out. No greeting or sign-off, no "I" or "you", and no person's name (decisions are "made in review" or "left as suggested"; `test/handoff.test.ts` keeps names and a letter's voice out), nothing in all caps but the contract's own quoted words and its name's abbreviations, no leading spaces, never two blank lines in a row. Its words are fixed in the code, never the model's.
- **Sheet** (`HandoffSheet`, under 768, in Queue; its inside `HandoffSheetInside`): the contract sheet's motion, corners, dimming and ground (`excerpt`); the page behind `inert`. Its header is the contract sheet's: the handle's strip, then a 56px glass bar (`.app-bar`, 68px in all) with the copy and close buttons at its right edge, each a `CLOSE_BTN` in its own circle, close where the contract's sits (20px from the sheet's top, 12 from its right); a copy shows "Copied" under the copy button for `--tip-hold` and announces "Email copied". Then, `--sheet-body-top` (32px, the contract sheet's role for where its title starts, so the two can't drift) under the bar, the overline "Counsel brief" (`HANDOFF_WORDS.overline`, `type-eyebrow` in `faint`, like the Contracts overline) `--handoff-overline-gap` (6px) above the subject as the dialog shows it ("Contract review: <contract>", `type-heading`), the alert, the email's body. Its scroller is the email, a named tab stop (`role="region"`, "The email") as in the dialog. Focus goes to Close when it opens, Tab stays inside (`trapTab`), and focus goes back to the bar's brief button when it closes.
- **Alert** (`HandoffAlert`), after MUI's standard info Alert: above the email in the dialog (20px above its body) and in the phone's sheet, only while some notes have no decision made in review (`tally.leftAsSuggested`). `alert-bg` ground, no border, `rounded-alert` (11px), `--alert-pad-y` 6 and `--alert-pad-x` 16 around; `info` (outlined, `--alert-icon` 22px) in `alert-icon`, centred on the words, `--alert-icon-gap` 12 from them; the words (`HANDOFF_WORDS.alert`: "This brief gathers every note sent to counsel. You have N undecided notes. Once you've decided them, check back here for a consolidated brief.") in `alert-fg`, `type-alert` (14px, 450, at `--box-leading`, the email body's size and leading), `--alert-text-pad-y` 8 above and below. One variant.
- Never a send: ClauseCheck sends no mail. Copy takes the body only; the subject reaches the mail app by typing it (both show "Contract review: <contract>", not the subject line's count).

## Landing page (`app/landing/landing.tsx`, `app/page.tsx`)

The landing page, from the top: `LandingHeader` (the lockup and the theme switch, on the glass bar), `Illustration` (Adi's drawing, inline so it follows the theme, still: its animation rules are dropped from `illustration.ts`; decorative), the heading (`type-landing-heading`) and the line under it (`type-landing-lede`), the samples, then the playbook. Words: `LANDING_WORDS`.

- **Sample card** (`SampleCard`): one per saved run, 3:4, `rounded-note`, `card-edge`, `line-2` on hover, the focus ring on the card when its link has keyboard focus. The preview box (`sample-ground`: 0.99 in light, `excerpt`'s value; `inset`'s 0.183 in dark) holds the contract's first page, drawn by `ContractDocument` (no rule, so no underlines) at `--sample-zoom` with CSS `zoom`, on `doc-bg` with Soft's shadow as drop-shadows on a wrapper (`--drop-sample-page`, off in dark), cut at the box's bottom, its top-right corner curled (`PageCurl`: the page cut along a diagonal fold `--sample-curl-cut` from the corner, the flap folded flat over it in `sample-flap`, white in light and a dim gray in dark, its tip rounded, `--sample-curl-flap`, over a faint shadow, `sample-curl-shadow`; no shading); it takes whatever the text box leaves. Under it the company (`font-sample-company`, 550) and the contract's title (`muted`; `LANDING_WORDS.cardTitles` where the card shortens it: Trelica's drops "(version 2.0.0)"), one line each, a longer title ending in an ellipsis, `--sample-text-pad` (16px) on every side, so the text box is the same height at every width. The link is the company and the title, stretched over the card with `::after`: never wrap the card in a link, because the preview can hold links of its own (an address in the contract) and links can't nest. The preview is `aria-hidden` and `inert`. Variants: a sample (`s`) and a placeholder (`placeholder`: a blank page, a placeholder company and title from `LANDING_WORDS.placeholders`, no link), shown only from 768 to 1279, where 3 columns need six cards. The curl is on every card, placeholders too; no other curl (Canvas, SVG, shading, a highlight) exists.
- **Playbook rule** (`PlaybookRule`): one per rule, under the section's title "Contract Rules" (`SectionTitle` in `landing.tsx`: `type-landing-section` in `doc-ink`, centred over the two columns, a 1px line in `note-divider` on each side from the rules' edge to `--landing-section-rule-gap` (16) from the title, `aria-hidden`; `--landing-rules-gap` 60 above the rules, `--landing-title-gap` 84 below the samples; no line of text under it; words `LANDING_WORDS.playbook`), read-only, an open note's look with nothing to press: the title (`type-box-title`) and Required or Preferred (`type-eyebrow`, `faint`), a divider, then Rule, Clause (its subject; was Subjects) and Counter (the standard fix, the review box's word for it; `LANDING_WORDS.rows`) in the flag box's label-and-value rows, every value plain text with no quotation marks (`divider-from-value`, `note-divider`). It fills its grid cell (`h-full`): on the landing page the rules are one grid, from 768 with rows of `1fr`, so every rule is as tall as the tallest (on a phone each is as tall as its content, Dec 18); from 768 two columns of five reading down each (r1–r5, r6–r10), as wide as the samples, `--playbook-gap` (24px) across and down; one column on phones. One variant; Ledger, Split and the single column (Dec 18) were set aside.

## Adding a component

Build it from roles only, put it in `app/review/` (or `app/landing/` for the landing page), add it to this file with its variants, and add a live specimen to `/system` (`app/system/page.tsx`, `live.tsx`).
