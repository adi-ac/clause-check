# Page: contract spacing, engraved dividers, the box title in Drummond

**Decided:** Dec 8, 2026, by Adi. **Status:** in production, `/review` (Margin and Queue). The values are roles in `app/globals.css`. It follows [Type: Drummond and Acumin](2026-12-08-type-drummond-acumin.md) and [Flag box: Ledger](2026-12-08-flag-box-ledger.md).

## What was picked

Adi's values, from "Copy values" on `/proto/page`:

| Setting | Value | Role in `app/globals.css` |
|---|---|---|
| Contract width (Margin) | Today's: at most 640px, row capped at 1240. 568 at 1280 and 1440, 604 at 1024, 416 at 768. | Unchanged markup |
| Space above each clause divider | 24px (0.86 of a body line) | `--clause-above` |
| Space below each clause divider | 24px | `--clause-below` |
| Above the first divider (under the title block, and under the Not-in-this-contract box) | 28px, one body line | `--doc-section` |
| Page top, above the contract's title | 32px | `--doc-page-top` |
| Gap between clauses in Queue's full-contract sheet | 32px (it has gaps, not dividers) | `--sheet-gap` |
| Contract dividers | Engraved: a dark 1px line with a light 1px line directly under it | `--color-groove-dark` `oklch(0.88 0.001 80)`, `--color-groove-light` `oklch(1 0 0)`, the `divider-groove` utility |
| The cited clause's divider | `line-cited` as its dark line, the same light line under it | `--color-line-cited` (unchanged) |
| Flag box dividers | Not engraved: today's single `line` | Unchanged |
| The rule's title in the box | Drummond Variable 600 Regular, 17.5px in Margin's note, 22px in Queue's card, with the old headings' line heights and tracking | `type-box-title`, `type-box-title-lg` (`--box-title-*`) |

**Line lengths, from Adi's browser in Drummond at 17.5px:** 85 characters a line at 1440 and at 1280 (568px), 88 at 1024 (604px) and 61 at 768 (416px). These are the first measurements on Drummond itself; this cloud session can't reach the Adobe kit.

**Removed with the change:**

- `--color-line-doc`, the old single line between clauses. `groove-dark` replaces it.
- The prototype-only roles for box grooves and their darker ground (`groove-box-dark`, `groove-box-light`, `groove-box-ground`), with their report rows.

**The color report** checks 53 pairs. The pair added in this round is the cited clause's divider (`line-cited` on the page, 4.47:1), held to 3:1 because it marks the clause the open rule cites. It also prints the groove pair:

- The dark line on the page is 1.31:1, and the light line is ΔL 0.032 lighter than the page, so it shows.
- Both separate clauses without carrying meaning of their own, so the report prints them without holding them to 3:1.

## Why

Adi said the contract felt crammed. For the dividers, his reference was a product table whose row dividers are a darker hairline over a lighter one. He set every value himself on the real review screen; no reasons were recorded beyond the picks. Here is what the values do:

- **Spacing.** Each clause gets the same room above and below its divider, 24px. The section break under the title block is a full body line, so it's a step larger than a clause break.
- **Width.** Today's width stays. The wider options showed their own characters per line beside them.
- **Box title.** The rule's title in the note is the contract body's size in Margin.

## Tried and set aside

All on `/proto/page`, on the real review screen with the saved runs, behind a variant picker and a Tune panel. The route is deleted; its code is in the commits below.

| Commit | What |
|---|---|
| e436842 | Spacing options Today (12/12 around each divider, 24 under the title, 32 page top), Even (16/16, 32, 32), Roomy (24/16, 40, 40) and Open (28/20, 56, 48), with sliders. Engraved dividers, separately for the contract and for the flag box, with tunable lightness. A darker box ground under the box's grooves, because a white line barely shows on the near-white box (ΔL 0.012). The box title in Drummond, with weight, Regular or Italic, and sizes. |
| 7bc8b99 | Adi's picks as the defaults, and the contract's width as the picker. **Slim notes** made the notes 320 (+80 to the contract at 1280, Dismiss wrapping under). **Slim both** made the notes 320 and the sidebar 160 (+120). **Sidebar at 1440** kept the notes at 360 and moved the contract list into the header from 1280 to 1439 (720 at 1280). A slider set the contract's widest. Characters per line were measured live; past 90 the label said so. |
| 3044c25 | A correction to the type record's fallback line-length figure. |

The flag box's grooves, the darker box ground, the Roomy and Open spacing, the italic title and the three wider widths were all set aside.

## What it costs

- **Lines are still long.** 85 characters at 1280 and 88 at 1024 are above the usual 75. Adi chose to keep the width; narrowing the column would bring the count down, and shrinking the type is ruled out.
- **A longer contract.** Each clause now takes 24px more vertical space than before (12 more above its divider and 12 below). On Northwind's 15 clauses that's 360px, about a screen's third at 900 high, so there's more scrolling between notes.
- **The engraved line needs a ground darker than white.** The light line only shows because the page (0.968) is darker than it. If the page ever goes white, the light line vanishes and only the dark line is left. That's why the flag box, on its near-white surface, keeps a single line.
- **The box title is in the contract's family.** The rule's title is ClauseCheck's words set in the contract's font, which bends the rule the type system was built on: serif for the contract, sans for the tool. It's the one exception, and it's a heading only.
- **Margin's notes still sit 12px below their clause's divider.** The note's offset from its clause wasn't part of the round, so a note now lines up 12px above its clause's heading (24 below the divider) instead of level with it.
