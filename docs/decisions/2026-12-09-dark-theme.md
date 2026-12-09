# The dark theme and the header's theme switch

**Decided:** Dec 9, 2026, on Adi's brief (straight into production, no prototype round). **Status:** in production on the `brand` branch (not merged yet). The values are in `app/globals.css`; the switch is `app/review/theme-switch.tsx`.

## The header

- **"Playbook: SaaS vendor · 10 rules" is gone** from the header. It was its own element, so nothing else moved with it.
- **On the right now:** the decided-flags progress (the bar from 1024 wide, then "0 of 7 flags decided", "0/7" on phones), then the theme switch.

## The theme switch

- **Three icon pills:** System (a monitor), Light (a sun) and Dark (a moon), in a pill-shaped track. The track uses the decision buttons' border and ground (`btn-border`, `btn-bg`), and the chosen pill is filled like a decision (`decided-bg`, `decided-fg`). The pills are 28px in a 34px track, icons only at every width.
- **Semantics.** It's a `radiogroup` labelled "Theme", each pill a `radio` with an `aria-label` ("System theme", "Light theme", "Dark theme"). Tab stops once, on the chosen pill. The arrow keys move and choose, and wrap; Home and End go to the ends.
- **Tooltips.** Each pill shows its name below it after half a second of hover with a fine pointer, at once on keyboard focus, and never on touch. It's `aria-hidden`, since the label already names it.
- **System is the default** and follows `prefers-color-scheme` live: the CSS does that by itself, so a system change applies at once.
- **Light or Dark overrides it.** The choice goes on `<html>` as `data-theme` and is kept in `localStorage` (`clausecheck-theme`), wrapped in try/catch: with storage blocked, the choice holds for the page only. Picking System clears both.
- **No flash.** A one-line script in `<head>` (`app/layout.tsx`) sets a kept choice before first paint. With the app's JavaScript blocked, a kept Dark choice still paints dark. `<html>` has `suppressHydrationWarning` for that attribute.
- **Browser chrome.** `<meta name="theme-color">` is given per scheme (#ffffff light, #201d1b dark, the header's `surface`), and the switch repoints both tags when the reader overrides the system. `color-scheme` follows the theme, so the contract select and the scrollbars turn dark too.

## The dark values

Every `--color-*` role has a dark value, in two blocks that must hold the same declarations: `:root[data-theme="dark"]` (the override) and `:root:not([data-theme="light"])` inside `@media (prefers-color-scheme: dark)` (System). `npm run color-report` parses the light `@theme` block and the dark block separately and checks all 59 pairs in each. It fails on any pair under its target in either theme, a value outside sRGB, a light role with no dark value, or any difference between the two dark blocks.

The method followed Paper's own notes on dark mode (`docs/decisions/2026-12-07-color-paper.md`, "Light mode only"):

- **Grounds.** A dark warm ground for the contract, not black: `page` and `doc-bg` oklch(0.2 0.008 55), #191513, on the contract's hue. Elevation reads as light on dark, so what sits on the page (cards, notes, the header, buttons: `surface`, `btn-bg`) is a step lighter, 0.235. What's recessed (`sunken`) is a step darker, 0.185. The inset ground (the front box, Queue's excerpt) sits between them, 0.22.
- **The tool's graphite is mirrored, keeping hue 80 and chroma 0.001:** ink 0.96, ink-2 0.9, muted 0.86, faint 0.85.
  - APCA's reverse polarity (light on dark) is stricter than its normal one. Muted and faint need L 0.85 or more to keep |Lc| 75 on every ground, so the four steps sit closer than in light (0.25–0.45 there).
  - Each text role is at the lowest L that passes all its pairs, solved in steps of 0.005.
- **The contract's ink is mirrored to a warm paper-white,** hue 70 with a little chroma: doc-ink 0.95, doc-text 0.91, doc-faint 0.85. The cited words (`mark-ink`) are doc-ink. The front box's cited gray line (`mark-ink-2`) is 0.9, ink-2's value.
- **The brand orange and the underlines, on hue 45.** The brand orange as it is, oklch(0.66 0.185 45), is 4.99:1 on a dark card and 5.42:1 on the page, well over a graphic's 3:1. So `brand` and the solid underline (`mark-line`) keep their light value, and the mark and the favicon stay exactly the brand orange. The other quotes' dotted underline (`mark-line-other`) is re-picked darker on hue 45, oklch(0.46 0.09 45). That makes it 2.45:1 on the page, decorative as in light (1.94:1 there).
- **Suggested and decided, inverted.** The suggestion is a light outline (`suggest-border` 0.85) on a lifted tint (`suggest-bg` 0.285) with light text. A decision, the strip's decided step and the switch's chosen pill are filled in the contract's light ink (`decided-bg` 0.9) with the dark ground's color on it.
- **Status hues re-picked on the same hues.** Flag and not found stay on 32, passed and depends on 160. Text is at the lowest L that keeps |Lc| 75 on a card: `flag-ink` 0.86 0.076 32 and `pass-ink` 0.84 0.1 160, which is 10.6:1, Lc 75.3. Dots are lifted to 0.68 to stay well over 3:1 (5.4:1 and 6.6:1). The error red is 0.865 0.07 32, a little stronger than the flag text and as close to it as in light (still the open item in the Paper record).
- **Selection, progress and focus** are the contract's light ink (0.88 0.02 60).
- **Cards.**
  - The card edge becomes a light hairline, white at 10% (`card-edge`, 1.32:1 over the page).
  - The shadows soften to near nothing: `card-shadow` and `card-shadow-near` are black at 12% and 10%, nearly invisible on a dark ground.
  - Queue's sheet and the sticky decision bar had literal `rgba` shadows. They're now roles too, `shadow-sheet` (`sheet-edge`, `sheet-shadow`) and `shadow-bar` (`bar-shadow`), so their edge and shadow change with the theme; light keeps its values.
- **The chevron** is 0.6 gray, 4.23:1 on a card. **The strip's undecided step** is 0.58 gray, 4.23:1.

| Role | Light | Dark |
|---|---|---|
| `page` | oklch(1 0 0) | oklch(0.2 0.008 55) |
| `doc-bg` | oklch(1 0 0) | oklch(0.2 0.008 55) |
| `surface` | oklch(1 0 0) | oklch(0.235 0.006 60) |
| `btn-bg` | oklch(1 0 0) | oklch(0.235 0.006 60) |
| `sunken` | oklch(0.952 0.001 80) | oklch(0.185 0.006 60) |
| `inset` | oklch(0.985 0 0) | oklch(0.22 0.007 55) |
| `scrim` | oklch(0.2 0.035 55 / 0.28) | oklch(0 0 0 / 0.55) |
| `ink` | oklch(0.25 0.001 80) | oklch(0.96 0.001 80) |
| `ink-2` | oklch(0.37 0.001 80) | oklch(0.9 0.001 80) |
| `muted` | oklch(0.44 0.001 80) | oklch(0.86 0.001 80) |
| `faint` | oklch(0.45 0.001 80) | oklch(0.85 0.001 80) |
| `verified` | oklch(0.37 0.001 80) | oklch(0.9 0.001 80) |
| `doc-ink` | oklch(0.2 0.035 55) | oklch(0.95 0.014 70) |
| `doc-text` | oklch(0.26 0.03 55) | oklch(0.91 0.014 70) |
| `doc-faint` | oklch(0.47 0.021 55) | oklch(0.85 0.018 65) |
| `mark-ink` | oklch(0.2 0.035 55) | oklch(0.95 0.014 70) |
| `mark-ink-2` | oklch(0.3 0.001 80) | oklch(0.9 0.001 80) |
| `mark-line` | oklch(0.66 0.185 45) | oklch(0.66 0.185 45) |
| `mark-line-other` | oklch(0.8 0.122 45) | oklch(0.46 0.09 45) |
| `line` | oklch(0.9 0.001 80) | oklch(0.32 0.004 60) |
| `line-2` | oklch(0.8 0.001 80) | oklch(0.42 0.004 60) |
| `hairline` | oklch(0.922 0 0) | oklch(0.3 0.006 55) |
| `front-rule` | oklch(0.93 0 0) | oklch(0.31 0.006 55) |
| `btn-border` | oklch(0.78 0.001 80) | oklch(0.45 0.004 60) |
| `btn-border-hover` | oklch(0.35 0.035 55) | oklch(0.82 0.02 60) |
| `selected` | oklch(0.3 0.035 55) | oklch(0.88 0.02 60) |
| `progress` | oklch(0.3 0.035 55) | oklch(0.88 0.02 60) |
| `focus` | oklch(0.3 0.035 55) | oklch(0.88 0.02 60) |
| `suggest-bg` | oklch(0.945 0.002 80) | oklch(0.285 0.005 60) |
| `suggest-fg` | oklch(0.16 0.035 55) | oklch(0.96 0.01 70) |
| `suggest-hover` | oklch(0.915 0.002 80) | oklch(0.32 0.005 60) |
| `suggest-border` | oklch(0.28 0.035 55) | oklch(0.85 0.02 60) |
| `decided-bg` | oklch(0.26 0.035 55) | oklch(0.9 0.014 70) |
| `decided-fg` | oklch(0.985 0.001 80) | oklch(0.2 0.008 55) |
| `flag` | oklch(0.6 0.15 32) | oklch(0.68 0.15 32) |
| `flag-ink` | oklch(0.5 0.13 32) | oklch(0.86 0.076 32) |
| `notfound` | oklch(0.6 0.15 32) | oklch(0.68 0.15 32) |
| `notfound-ink` | oklch(0.5 0.13 32) | oklch(0.86 0.076 32) |
| `pass` | oklch(0.6 0.1 160) | oklch(0.68 0.11 160) |
| `pass-ink` | oklch(0.46 0.09 160) | oklch(0.84 0.1 160) |
| `depends` | oklch(0.6 0.1 160) | oklch(0.68 0.11 160) |
| `depends-ink` | oklch(0.46 0.09 160) | oklch(0.84 0.1 160) |
| `strip-flag` | oklch(0.62 0.001 80) | oklch(0.58 0.001 80) |
| `strip-notfound` | oklch(0.62 0.001 80) | oklch(0.58 0.001 80) |
| `error` | oklch(0.47 0.178 32) | oklch(0.865 0.07 32) |
| `card-edge` | oklch(0 0 0 / 0.08) | oklch(1 0 0 / 0.1) |
| `card-shadow` | oklch(0 0 0 / 0.05) | oklch(0 0 0 / 0.12) |
| `card-shadow-near` | oklch(0 0 0 / 0.04) | oklch(0 0 0 / 0.1) |
| `sheet-edge` | oklch(0 0 0 / 0.06) | oklch(1 0 0 / 0.08) |
| `sheet-shadow` | oklch(0 0 0 / 0.2) | oklch(0 0 0 / 0.3) |
| `bar-shadow` | oklch(0 0 0 / 0.25) | oklch(0 0 0 / 0.35) |
| `chevron` | oklch(0.64 0 0) | oklch(0.6 0 0) |
| `brand` | oklch(0.66 0.185 45) | oklch(0.66 0.185 45) |

## Checks

- **Color report:** all 59 pairs in both themes. Light gained three, for the switch's icons, its chosen pill and the chosen icon.
- **Widths:** light (kept), dark (kept), System on a dark system and System on a light system, at 1440, 1280, 768 and 390, on all four contracts. Queue's sheet and the front box are included. There's no horizontal overflow anywhere, the header stays 48px tall, and the playbook line is gone.
- **The switch:** arrow keys, wrap, Home/End, the single tab stop, the kept choice across a reload, clearing on System, and a live system change all work.

## What it costs

- **A dark theme no one has picked yet.** These values come from Paper's notes and the contrast floors, not from a round with Adi. A `/proto` round could tune the ground's warmth, the step between page and card, and the status colors.
- **The tool's grays are compressed in dark.** With |Lc| 75 as the floor for all text, ink-2, muted and faint land between 0.85 and 0.9, so secondary text reads close to primary. Lowering the floor for the 11px eyebrows, or using weight for hierarchy, are the ways out.
- **The inset ground is faint in dark** (1.05:1 against the page, as in light). The front box is set apart by its corners and spacing more than by its ground.
- **The phone header is tighter.** At 390 the switch takes 94px, so the contract select shows "Try the …" instead of more of the name. It's still a native select and opens in full.
- **The switch's pills are 28px.** That's over WCAG 2.2's 24px minimum but under the 44px touch guideline; the header has no room for three 44px targets beside the lockup and the select.
- **The open items from Paper carry over:** the error red shares the flag hue (both themes), and flagged and passed dots are close under deuteranopia (dark ΔE 0.061).
- **Two dark blocks to keep in step.** CSS can't share one declaration list between a selector and a media query without a build step. The color report fails if they drift.
