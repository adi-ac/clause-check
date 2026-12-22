# Touch controls at their desktop sizes (Dec 21)

**Asked by:** Adi, from `/proto/touch-size` (deleted; code in 865c471). **Where:** 744 wide and up on a touch screen, both themes: the review, the landing page and every page with the header. Phones (743 and under) and a mouse at any width are unchanged.

## Why

On Adi's iPad every pill and button looked fatter than in a desktop browser at the same width. That was our own `pointer: coarse` sizing (Dec 7 to 17), not iPadOS: controls were drawn at 44px because a finger needs about 44px. What a finger needs is the area it can hit, not the shape it sees.

## Picked: Desktop sizes

From 744, a touch screen draws every control at the size a mouse gets. Its tap area stays 44px tall through an invisible `::before`.

| Control | Drawn before, on touch | Drawn now | Tap area |
| --- | --- | --- | --- |
| Closed notes, the header's contract picker, the Counsel Brief pill | 44px tall | 34.3 (`--pill-h`) | 44 tall, as wide as the pill |
| Theme switch, 744 to 1279 | 44 | 34.3 | its segments' |
| Its segments, 744 to 1279 | 38.8 circles | 29.1 circles | 29.1 wide, 49.1 tall |
| Theme switch, from 1280 | 32.7 | 31 | its segments' |
| Its segments, from 1280 | 28 circles | 26.3 circles | 26.3 wide, 46.3 tall |
| Decision buttons, dismissal reasons (Margin's note) | 44 | 36 | 44 tall |
| Cancel | 44 | 32 | 44 tall: 1 above, 11 below |
| The brief dialog's copy and Close | 44 circles | 36 circles (`--handoff-btn`) | 44 × 44 |
| Lockup | 44 | 19.5, its own height | 44 tall |
| Sidebar rows, from 1280 | about 61 | the same: they were always taller than their minimum | the row itself |

## How it's built

- **The larger sizes are gone.** `globals.css` no longer has a `@media (pointer: coarse)` block (`--pill-h` 44, `--switch-pad`, `--handoff-btn` 44), and `--pill-h-fine` went with it. Phones read none of them: their bar is `--bar-h`, their switch `--switch-h-phone`. The `pointer-coarse:` classes that are left are phones' (the lockup's 44px, Cancel's in the phone's card) and the landing cards' transform, which isn't a size.
- **One utility, `tap-area`** (`globals.css`), on a coarse pointer from 744 only: a `::before` centred on the control, `--tap-h` (44px) tall. It's absolute and paints nothing, so it moves and shows nothing. A control sets what differs beside it: `--tap-x` (its sides), `--tap-shift` (how far it moves down), `--tap-press`.
- **The switch's segments** keep the `::before` they had: 10px above and below, with a mouse too.
- **Cancel** is 7px under the last reason, whose area takes 4 of those. Its area moves down 5px (`--tap-cancel-shift`), so 2px stay between them and rounding never gives one the other's edge.
- **Decision buttons on two rows.** When they don't fit one row, Dismiss drops 6px under the others. Its area then moves down 4px (`--tap-wrap-shift`), to its own edge above and 8 below; the others keep 4 and 4, and 2px stay between them (with 1px, WebKit gave Dismiss a tap 4px under the others). It's CSS alone (`tap-area-wraps`): the row is a container, and a button as wide as its row is alone in it.
- **A pressed decision button** shrinks to 0.97, and its area would shrink with it, so a tap on the area's edge began on the button and ended off it: no click. `--tap-press` scales the area back up while it's pressed.
- **While things move:** the copies a note unfolds with take no taps, the open box and the picker's menu are above the notes' areas, and nothing is painted in a theme's cross-fade.
- **A closing note (fixed Dec 22, from Adi's iPad).** `tap-area` positions the pill, so on touch the real pill painted over the shrinking card from the first frame, with both titles, the state icon and two chevrons on top of each other for about 100ms. The card's frame is now `z-index: 1`, over the pill (`cardFrame` in `note-motion.ts`; in the motion record).

## Set aside

- **Today (the 44px drawn sizes).**

## What it costs

- **The target you see is smaller than the area you can tap.** Someone aiming at the edge of a 34px pill has 5px more than they can see, and nothing says so.
- **Two places can't give 4px on both sides,** because the gap is smaller than two areas: Cancel has 1px above it, and Dismiss has nothing above it when it wraps. A tap there goes to the neighbor.
- **The switch's segments are 26 to 29px wide.** They touch their neighbors, so only their height reaches past 44. They were 28 to 39.
- **The open note's header,** which closes it, never had a touch size: about 22px tall. It's unchanged.
