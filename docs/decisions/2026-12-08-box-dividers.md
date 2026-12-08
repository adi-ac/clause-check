# Flag box: dividers from the value text, 16px around each

**Decided:** Dec 8, 2026, by Adi. **Status:** in production, `app/review/flag-box.tsx`: Margin's open note and Queue's card. The values are roles in `app/globals.css`. This follows [Flag box: Ledger](2026-12-08-flag-box-ledger.md) and [Page: spacing, dividers, the box title](2026-12-08-page-spacing-dividers.md).

## What was picked

Adi's values, from "Copy values" on `/proto/box`:

| Setting | Value | In the code |
|---|---|---|
| Dividers between the box's rows (Finding, Rule, Confidence, Depends on, Impact, Counter, Suggestion) | Start where the value text starts, not at the label column. They run from 104px in Margin's note (the 92px label column plus the 12px gap) and from 100px in Queue's card (88 plus 12) to the right edge. | `divider-from-value` utility; `--box-value-at-note`, `--box-value-at-card` |
| The divider under the title, in Margin's note | Unchanged: the box's width inside its 14px padding | The first row keeps its own border |
| The divider over the buttons | Unchanged: Margin's inside the padding; Queue's bottom bar edge to edge | Unchanged |
| Padding around each of the box's dividers | 16px below and 16px above (was 12 and 12), on the 4px scale. This covers each row, the space under the title block, and the space over and under the button bar's divider. | `--box-pad-above`, `--box-pad-below` |
| Margin's columns | Today's: sidebar 200, contract 568 at 1440 and 1280; no sidebar and 604 at 1024 | Unchanged |

The divider's color is unchanged (the `line` role), so the color report is unchanged: 53 pairs, all passing.

## Why

Adi picked these on the real review screen with the saved runs; no reasons were recorded beyond the picks. Here is what the values do:

- **Dividers from the value text.** The label column (FINDING, RULE, …) reads as one uninterrupted column, and each divider separates only the text it sits over.
- **16px padding.** Each section gets 4px more room above and below its divider. That's a step up on the 4px scale, below the contract's 24.

## Tried and set aside

All on `/proto/box` (commit 7a5b277), on the real review screen with the saved runs, behind a variant picker and a Tune panel. The route is deleted; its code is in that commit.

**Columns in Margin**, with characters per line and what each column gained or lost at 1440, 1280 and 1024:

| Option | 1440: sidebar · contract · notes | 1280 | 1024 |
|---|---|---|---|
| Today (kept) | 200 · 568 · 360 | 200 · 568 · 360 | none · 604 · 340 |
| Equal sidebars: the contracts list and the notes the same width (300 by default, with a slider), so the contract sat centred | 300 · 640 · 300 | 300 · 568 · 300 | today's |
| Equal columns: the contract and the notes the same width | 200 · 564 · 564 | 200 · 484 · 484 | none · 472 · 472 |

**The box:**

- **Edge-to-edge dividers.** The divider under the title and the one over the buttons ran to the box's border in Margin's note. Queue's card already did. Set aside: both stay inside the note's padding.
- **Row dividers from the label column.** Today's behaviour, replaced.
- **Other padding.** Today's 12 and options of 20 and 24, with separate sliders for above and below. Set aside for 16 and 16.

## What it costs

- **Taller boxes.** Each row gets 8px more height, and a flag shows six to eight rows, plus 4px under the title and 8px around the button bar. Margin's open note is about 60 to 75px taller, and Queue's card scrolls about as much further. The decisions in Queue are stuck to the bottom, so they're always in reach.
- **Shorter dividers.** The row dividers start 104px in (100 in the card), so each row is set apart by a shorter line. The labels have no line between them, so a reader lines a label up with its value by position alone.
- **Two kinds of line in one box.** The divider under the title runs the box's width and the others don't. That difference marks the title block off from the rows, and it's on purpose.
- **A drawn line, not a border.** The rows' divider is a 1px background line under a transparent border (`divider-from-value`), like the contract's engraved light line. Anything that later sets a row's background image would hide it.
