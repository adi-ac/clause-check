# Type: Timeless

**Decided:** Dec 7, 2026, by Adi. **Status:** replaced on Dec 8 by Drummond and Acumin ([2026-12-08-type-drummond-acumin.md](2026-12-08-type-drummond-acumin.md)). Timeless and its files are gone from the app; this record keeps what it was and why. The code is in 07fba1a.

## What was picked

Two families from Adi's font library, both variable fonts whose cut is set by the STYL axis.

- **The contract** (Margin's contract, Queue's clause excerpt and neighbouring lines, the full-contract sheet) is set entirely in Timeless Serif.
- **Everything ClauseCheck says** (the notes and boxes beside the contract, Queue's card, buttons, labels, header) is set in Timeless Sans, Sans cut (STYL 100). The tool side's values are the ones it had in rounds 3 and 4.

The values, from Adi's Tune panel:

| Role | Font and cut | Size / line height | Weight |
|---|---|---|---|
| Contract body (`type-clause`) | Timeless Serif, Text cut (STYL 100) | 15px / 1.6 | 400 Regular |
| Contract title (`type-title`) | Timeless Serif, Display cut (STYL 0) | 34px / 1.1, −0.01em | 500 Medium |
| Clause headings (`type-clause-head`) | Timeless Serif, Text cut | 15px | 600 Semibold |
| § numbers (`type-ref`) | Timeless Serif, Text cut, proportional lining figures | 15px; 13px in the sheet's 40px column (`type-ref-gutter`) | 500 Medium; 600 for the clause the open rule cites |
| Tool text (`type-ui`) | Timeless Sans, Sans cut | 14px / 1.45 | 420 Regular |
| Rule titles (`type-heading`, `type-heading-lg`) | Timeless Sans | 16px / 1.3 and 22px / 1.2 | 600 |
| Labels, tags, keys, buttons | Timeless Sans | 11–12px; buttons take their size from the layout | 500–600 |

The same sizes apply on phones. In Queue at 390 wide, 15px Serif sets about 49 characters a line. It reads comfortably there and is still a step above the 14px tool text, so phones get no override.

The home page also moved from Allo to Timeless Sans, so Allo is no longer loaded and its file is deleted.

## Why

Adi wanted the contract to read as a document and the tool to read as the tool. One serif family carries every word the contract says, and one sans carries every word ClauseCheck says, so whose words are whose is clear without color or boxes.

The headings are heavier than the body. The title is Display Medium, a larger and quieter cut than the Text Semibold clause headings. That replaces round 3's problem, where a Display 400 title sat lighter than Text 600 headings.

## Tried and set aside

All rounds ran on the real review screen at `/proto/type`, behind a variant picker, on the saved runs. The route is deleted; its code is in the commits below.

| Round | What was tried | Set aside | Code |
|---|---|---|---|
| 1 | **Document**: Timeless Serif Text for the contract's words, Timeless Sans for the tool (the structure this pick returns to). **Instrument**: Allo for reading and UI, PP Fraktion Mono for § numbers, tags, labels and keys. **Reading**: PP Neue Montreal Text 17px for the contract, PP Neue Montreal for the tool, no mono, no capitals. | Dec 7, all three | 4f79134 |
| 2 | Six Pangram Pangram pairings, each a serif for the contract's title and headings, a sans for its body and a sans for the tool: **Editorial** (Editorial New / Neue Montreal), **Book** (Writer / Radio Grotesk; Acma was dropped first because it read as a serif at body size), **Didone** (Eiko / Object Sans), **Slab** (Right Slab / Right Grotesk), **Museum** (Museum / Frama Text, Mori for the tool), **Kyoto** (Kyoto / Telegraf, Facet for the tool). | Dec 7: Adi chose Timeless over the Pangram fonts | 2663572 |
| 3 | **Timeless**: Serif for the title (Display 400), clause headings and § numbers (Text 600); Timeless Sans for the contract body at 18px (about 71 characters a line at 1280) and the tool. | Dec 7: body too large, title lighter than the clause headings | 88af164 |
| 4 | Three Timeless presets plus a Tune panel. **Sans 16** (Sans body 16px, title and headings 700, § 500), **Sans 17** (Sans body 17px, title and headings 600, § 400) and **Serif** (Serif Text body 18px, title and headings 700, § 500). The panel tuned the body's family, size and line height and the three weights live, with characters per line. | Dec 7: Adi took his values from the panel instead (Serif, 15px, title 500, headings 600) | cb5d557 |

## What it costs

- **Long lines on desktop.** At 1280 wide the contract column is 568px, and 15px Serif sets about 85 characters a line, above the usual 75. (768 wide: about 62. 390 wide: about 49.)
  - **First item for the layout step:** narrow the contract column rather than enlarging the type, for example a `max-width` in `ch` on Margin's contract column.
  - In Timeless Serif `1ch` is the width of the zero (0.59em, 8.85px at 15px), wider than the average character (about 6.7px). So about 75 characters a line is about `57ch`, roughly 500px, not `75ch`.
- **Contract and tool text are close in size** (15px and 14px). Their hierarchy comes from the family change, not from size. A reader who doesn't register serif against sans gets little help telling them apart until color and layout add it.
- **The cut lives in an axis.** `font-variation-settings` is one property, so every role that sets it names STYL. Anything new that sets it without STYL falls back to Timeless Sans's Grotesk cut or Timeless Serif's Display cut. Tailwind's preflight already does this to `kbd`; `globals.css` sets it back.
- **Two variable files on every page:** about 330KB (Sans 212KB, Serif 117KB). Both are preloaded, including on the home page, which uses only the Sans.
- **License.** Timeless is under the Timeless Free Font License 1.2: check timeless.co/type/license before the deployed app uses it.
- **Pangram files in git history.** They're gone from the tree, but commits 4f79134 and 2663572 hold PP*.woff2 files. The Pangram EULA forbids making them public, so the clean public copy at launch must be a fresh history, not this repository's.
