# Color

Every color is a role in `app/globals.css`, set through its Tailwind utility. Values are plain `oklch()`. Light is the `@theme` block; dark overrides it in `:root[data-theme="dark"]` and in an identical `prefers-color-scheme` block. `/system#color` shows every role, its two values, where it's set and its pairs.

## Which ground

```
Is it the contract's own page?
 ├── Margin's page → bg-page (the page is the contract's ground)
 ├── The phone's contract sheet, or the phone note's contract box → bg-excerpt
 └── No
      ├── Something that sits on the page (a note, a menu, a card, a pill, a button) → bg-surface
      ├── Pressed, or the decided line → bg-sunken
      ├── The theme switch's track → bg-inset
      ├── The landing page's sample cards' preview box, behind the page → bg-sample-ground (0.18 in dark since Dec 19; on a phone the samples' section sets it to sample-ground-phone, and sample-flap to sample-flap-phone (0.269 in dark; sample-flap is 0.22 from 744), and --drop-sample-page to --drop-sample-page-phone (6% and 8%; from 744 3.6% and 4.8%), and the page's doc-bg and note-divider to sample-page-phone and sample-divider-phone: in dark 0.075, 0.22 and 0.3; in light the same as the roles they stand in for)
      └── The phone sheet's close button → bg-sheet-close
```

Never put a ground behind a section of the contract. The phone's two `excerpt` grounds are the only exception, and both are whole surfaces.

## Which text color

```
Is it the contract's words?
 ├── Yes
 │    ├── The title, a clause or section heading, a cited § number → text-doc-ink
 │    ├── Body → text-doc-text
 │    ├── A § number not cited → text-doc-faint
 │    ├── Cited words → markClass(r, mark) (text-mark-ink and the underline)
 │    └── A URL or an email → the Linked component (doc-link)
 └── No (ClauseCheck's words)
      ├── Text and values → text-ink
      ├── A company in the contract picker's menus → text-menu-company (the chosen one) or text-menu-company-other
      ├── Secondary text, icons in buttons → text-ink-2
      ├── Muted text (the parties line, a contract's title under its company) → text-muted
      ├── Labels in the eyebrow role → text-faint
      ├── A state's word → STATE_INK[stateKind(r)]
      ├── The quote check → text-verified, or text-flag-ink when it fails (the flag's ink, like "Needs your judgment")
      └── A disabled icon → text-line-2
```

## Lines and edges

- Between the contract's clauses: `border-hairline`. In Margin it's `note-divider`, the open note's dividers' color (Margin's contract column sets `--color-hairline` to it; dark unchanged); in the phone's sheet it's `note-rule`, the phone note's dividers' color (the sheet sets `--color-hairline` to it).
- Inside the flag box: `border-line`, between rows `divider-from-value`. Inside the phone note the note sets `--color-line` to `note-rule`; its contract box's edges are `excerpt-rule`. Margin's open note sets `--color-line` to `note-divider` (note-rule's value in light, line's in dark).
- A card's edge: `border-card-edge` (black 8% light, white 10% dark).
- A control's border: `border-btn-border-note`, on hover `border-btn-border-hover`. The decision buttons that aren't recommended (Margin's open note and the phone's note) and, since Dec 14, the dismissal reasons take it; `btn-border` is gone.
- A pill's stroke on hover: `hover:border-pill-hover`, easing over 150ms from `border-card-edge` at rest. Three pills take it, from 744: a closed note, the header's contract picker and Counsel Brief (Dec 23; not `line-2`, which the sheets' handles, the disabled icons and /run's rows keep).

## States

A rule's state takes an icon color and a word color, never one for both:

```tsx
// Correct (flag-box.tsx): the icon in its icon role, the word in its ink role
<span className={`inline-flex items-center font-medium ${STATE_INK[stateKind(r)]}`}>
  <BoxIcon r={r} /> {stateLabel(r)}
</span>

// Incorrect: a literal red, and the icon's role used for text
<span className="text-red-600"><StateIcon r={r} /> Flagged</span>
<span className="text-flag-icon">Flagged</span>
```

Flagged and Not found share a hue (32); Passed and Partially Passed share one (160). The icon's shape and the word tell them apart. Never rely on color alone.

## Decisions

- Suggested: `bg-suggest-bg text-suggest-fg border-suggest-border`, hover `bg-suggest-hover`. Exactly one per flag, until a decision.
- Chosen: `bg-decided-bg text-decided-fg border-decided-bg`.
- Other: `bg-btn-bg text-ink border-btn-border-note`.

## Dark

Every role has a dark value. Grounds are neutral gray with no tint; the page and the contract are pure black; elevation is a lighter gray, and every shadow role is transparent. Never add `dark:` utilities: the role changes, the markup doesn't.

```tsx
// Correct: one role, two values in globals.css
<div className="bg-surface text-ink" />

// Incorrect: a per-component dark override
<div className="bg-white text-neutral-900 dark:bg-neutral-900 dark:text-neutral-100" />
```

## Adi's choices

Pairs under target in one theme, marked `choice` in `PAIRS`: the cited words' solid underline in light (2.70:1 and 2.63:1); in dark the state labels (Lc 53 to 55, over 7:1), the links and § numbers on `excerpt` (Lc 74.4 to 74.5, 10.26:1) and the tablet menu's highlighted title. Only Adi adds a choice.

The handoff's info alert, after MUI's standard info Alert, has three roles on `picker-icon`'s hue (255): `alert-bg`, its ground (oklch 0.955 0.02 255 in light, 1.14:1 on the card; 0.255 0.045 255 in dark); `alert-fg`, its words (0.36 0.09 255, 9.57:1, Lc 86.1; 0.88 0.045 255 in dark, 11.01:1, Lc 80.0); and `alert-icon`, its icon (0.56 0.17 255, 4.14:1; 0.74 0.13 255 in dark, 6.84:1). No border. Used nowhere else. "Copied", under the copy button, is `decided-fg` on `decided-bg`, the decided button's pair.

The handoff's copy tip has two looks. "Copied" is `decided-bg` with `decided-fg`. "Couldn’t copy" (`.copy-tip[data-failed]`) has roles of its own, `tip-error-bg` and `tip-error-fg`:
- light: the Not found label's red, oklch(0.545 0.207 32) (`notfound-ink`'s value, not the icon's 0.6 0.18 32, where white was 4.29:1), with white text, 5.49:1, Lc 80.8;
- dark: oklch(0.74 0.12 32), the label's and icon's red there, with black text, 8.69:1, Lc 56.7 (Adi's choice, `choice: "dark"`, as the dark state labels; white would be 2.42:1).

The brief dialog's copy and Close circles have their own ground, `dialog-btn`: `surface`'s white in light, and in dark oklch(0.285 0 0), `sheet-close`'s gray, lighter than the dialog's own `surface` (0.219), 1.21:1. Their icon stays `ink-2` (10.00:1, Lc 78.7 in dark), with `shadow-seg`'s white-10% inward stroke. Hover and pressed have their own grounds, `dialog-btn-hover` and `dialog-btn-press`. In dark they're oklch(0.32 0 0) and oklch(0.3 0 0), so hover steps up from rest (1.13:1) and pressed sits between the two (1.07:1 below hover), not near black as `sunken` was. The icon on hover is `ink` at 10.74:1 (Lc 89.7). Pressed, it's 11.54:1 (Lc 90.9) with a mouse (`ink`, still hovered) and 9.50:1 (Lc 77.9) by touch (`ink-2`). In light they're white and `sunken`'s gray (0.952), as before.
