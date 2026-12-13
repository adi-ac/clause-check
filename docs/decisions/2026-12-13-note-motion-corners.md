# Margin's note motion and corners

Dec 13, Adi's picks from `/proto/margin-motion` (deleted; code in 3fc01a7 and dd55031). Tablet and desktop only (768 and up); phones unchanged.

## Picked

| What | Value | Role |
| --- | --- | --- |
| How a note opens and closes | Today's, unchanged: the pill and the open note swap in one frame, the notes below move in that frame, the chevron turns 180ms on mount, the contract smooth-scrolls | — |
| The open note's top corners | 18px (were 16) | `--radius-note-top` (`rounded-t-note-top`) |
| Its bottom corners, over the decision buttons | 24px (were 16) | `--radius-note-bottom` (`rounded-b-note-bottom`) |
| Its bottom corners, Passed (no buttons) | the top's 18px | `rounded-b-note-top`: the same role as the top, so a Passed note is even all round and follows the top if it changes |
| The selected contract's card in the sidebar (from 1280) | 12px (was 11) | `--radius-contract` (`rounded-contract`) |

The note picks its bottom by whether it has the button bar: `margin.tsx`'s `Note` gives an open note `rounded-t-note-top` and, at the bottom, `rounded-b-note-top` when `r.state === "passed"` (the same test that leaves out the buttons and adds `--note-pad-end`) or `rounded-b-note-bottom` otherwise. The collapsed pill stays `rounded-full` at `--pill-h`. `--radius-note` (16px) stays, for the tablet header picker's menu and /system's own cards.

## Today's motion, measured (the audit, Chromium, Northwind)

- The 34.3px pill becomes the open note (507px tall for Payment terms) in one frame; its top moves 9.5px up so the title's first line stays on its line (1037.2px before and after); the title changes from 14px Acumin 500 to 17.5px Drummond 600 and moves left (the state icon goes).
- The notes below move in the same frame: +383 and +273px at 1440 and 1024, +353 and +212 at 768, and back on close.
- The chevron is the only animation: 180ms on mount, cubic-bezier(0.215, 0.61, 0.355, 1): 46° after one frame, 163° at 100ms, 180° at 166ms; the closing pill's turns back the same way.
- The underline swaps in the same frame. The contract's scroll is the browser's smooth scroll, about 300ms on its own curve, starting a frame after.

## Set aside

All three in 3fc01a7 (`app/review/margin-motion.ts` and Margin's placement hooks; gone from production, which never ran them):

- **a Reveal**: a tween (Drawer, open 300ms, close 220ms). The box unrolled from the pill's height under a clip, a copy of its edge riding the clip, the title fading in after the pill's label and the rows 60ms later, the notes below on the same frames. Costs: the frame was mostly open before the rows showed, so it read as an empty card for about 60ms; the clip and the shadow's fade repainted every frame; a closing box was its old element put back on the page, adding layout and paint to the change's frame.
- **b Morph**: the same frame on a critically damped spring (response 400ms open, 320ms close), the pill's title travelling into the box's and growing from 14px to 17.5px, the chevron travelling and turning with it. Costs: the two fonts crossed for about a fifth of the move (double text at 0.25x); no bounce possible (the edge would part from the body, or the notes below would overlap the closing pill); the same repaint costs.
- **c Quiet**: the layout at once, the box's content fading in (150ms), the notes below sliding out from under it (180ms). Costs: the notes overlapped under the box for those 180ms, and the opened note still jumped.

Under Reduce motion all three only faded. Checked at 1440, 1024 and 768 in Chromium and WebKit, light and dark, at 0.25x: no overlaps in Reveal and Morph, no reversals, nothing moving after landing.

## Costs

- The note's motion stays a jump: the notes below still move up to 383px in one frame. The chevron and the scroll are the only cues.
- Two radii for one card: the bottom is 6px rounder than the top when the buttons are there, a deliberate difference (the pill buttons sit in the bottom corners' curve).
