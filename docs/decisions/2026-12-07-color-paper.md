# Color: Paper

**Decided:** Dec 7, 2026, by Adi. **Status:** the app's color roles, the `--color-*` variables in `app/globals.css`. `/review` and the home page use them. Type (Timeless) and layout (Margin + Queue) are unchanged.

**Since Dec 8:** three roles were added for the flag box's confidence bar (`conf-low`, `conf-med`, `conf-high`). Two roles were removed with the pieces that used them (`conf-on`, the old bars; `error-wash`, the "Needs your judgment" chip), and so were the two key-hint pairs. The color report now checks 52 pairs. See [2026-12-08-flag-box-ledger.md](2026-12-08-flag-box-ledger.md). The values below are unchanged.

## What was picked

Paper, tuned by Adi in its Tune panel. The idea, as it was proposed: the contract reads as printed in brown-black ink, the tool annotates it in graphite, and there is one yellow highlighter and no colored accent. A suggestion is outlined on a tint, and a decision is filled in ink.

Adi's values, from "Copy values", exactly:

> Paper · neutral h80 c0.001 · accent h55 c0.035 · highlight h98 c0.15 l0.92 · status flag 32, not found 32, passed 160, depends 160, error 32 · contrast 52/52 pass

Against Paper as proposed, he changed:
- **The neutral tint's chroma:** 0.014 → 0.001.
- **The status hues:**
  - Flagged and not found: 52 → 32.
  - Passed and passed with a dependency: 135 → 160.
  - The error red: 15 → 32.

The ink (hue 55, chroma 0.035) and the highlight are as proposed.

What that means on screen:
- **The neutrals are close to gray.** At chroma 0.001 the paper, the surfaces, the dividers and the tool's text are gray in practice, not warm.
- **The warmth is in the ink.** It lives in the contract's brown-black text, the decision and Required fills, the focus ring, the open note's edge, and the yellow highlighter.
- **Flags are a brick red-orange,** and passes are a cooler green.

| Group | Role | Value |
|---|---|---|
| Surfaces | `page` | `oklch(0.968 0.001 80)` |
| | `surface` (notes, cards, header) | `oklch(0.988 0.001 80)` |
| | `sunken` (Explain, decided row, pressed) | `oklch(0.952 0.001 80)` |
| | `doc-bg` (Queue's excerpt, the sheet) | `oklch(0.975 0.001 80)` |
| | `scrim` | `oklch(0.2 0.035 55 / 0.28)` |
| The tool's words | `ink`, `ink-2`, `muted`, `faint` | `oklch(0.25 0.001 80)`, `oklch(0.37 0.001 80)`, `oklch(0.44 0.001 80)`, `oklch(0.45 0.001 80)` |
| The contract's words | `doc-ink`, `doc-text`, `doc-faint` | `oklch(0.2 0.035 55)`, `oklch(0.26 0.03 55)`, `oklch(0.47 0.021 55)` |
| Highlight | `mark-strong`, `mark-pass`, `mark-depends` (primary quote) | `oklch(0.92 0.149 98)` |
| | `mark` (other quotes) | `oklch(0.955 0.083 98)` |
| | `mark-ink` | `oklch(0.2 0.035 55)` |
| Lines | `line`, `line-2`, `line-doc` | `oklch(0.9 0.001 80)`, `oklch(0.8 0.001 80)`, `oklch(0.885 0.001 80)` |
| | `line-cited` | `oklch(0.55 0.035 55)` |
| | `btn-border`, `btn-border-hover` | `oklch(0.78 0.001 80)`, `oklch(0.35 0.035 55)` |
| Selection | `selected`, `progress`, `focus` | `oklch(0.3 0.035 55)` |
| Decisions | `btn-bg` | `oklch(0.988 0.001 80)` |
| | `suggest-bg`, `suggest-hover` | `oklch(0.945 0.002 80)`, `oklch(0.915 0.002 80)` |
| | `suggest-fg`, `suggest-border` | `oklch(0.16 0.035 55)`, `oklch(0.28 0.035 55)` |
| | `suggest-chip`, `suggest-chip-ink` | `oklch(0.55 0.021 55)`, `oklch(0.44 0.001 80)` |
| | `decided-bg`, `decided-fg` | `oklch(0.26 0.035 55)`, `oklch(0.985 0.001 80)` |
| | `required-bg`, `required-fg` | `oklch(0.26 0.035 55)`, `oklch(0.985 0.001 80)` |
| Rule states | `flag`, `notfound` (dot, ring) | `oklch(0.6 0.15 32)` |
| | `flag-ink`, `notfound-ink` | `oklch(0.5 0.13 32)` |
| | `pass`, `depends` (dot, ring) | `oklch(0.6 0.1 160)` |
| | `pass-ink`, `depends-ink` | `oklch(0.46 0.09 160)` |
| | `note-flag`, `note-notfound`, `note-pass`, `note-depends` | `oklch(0.3 0.035 55)` |
| | `notfound-box` | `oklch(0.988 0.001 80 / 0)` |
| | `strip-flag`, `strip-notfound` | `oklch(0.62 0.001 80)` |
| Checks | `verified` | `oklch(0.37 0.001 80)` |
| | `error`, `error-wash` | `oklch(0.47 0.178 32)`, `oklch(0.96 0.02 32)` |
| | `conf-on`, `conf-off` | `oklch(0.37 0.001 80)`, `oklch(0.8 0.001 80)` |

**Contrast.** `npm run color-report` reads these values from `globals.css` and checks every pair the screen paints with them: 53 pairs, all pass.
- **Text pairs:** |Lc| 75 and 4.5:1, including the 11–12px labels.
- **Dots, rings, bars and the focus ring:** |Lc| 30 and 3:1.
- **Gamut:** every value is inside sRGB. `mark-strong`, `mark-pass`, `mark-depends` and `error-wash` overshoot by about 0.0003 in linear light, from writing a clamped chroma to three decimals. That's under one 8-bit step (`#ffe565` against `#ffe566`), so the check allows it.
- **What fails the report:** a pair below its target, or a value outside sRGB.
- **What it only prints:** the hue and color-blindness checks below.

## Tried and set aside

All three ran on the real review screen at `/proto/color`, behind a variant picker, on the saved runs. A Tune panel sat beside them, with a live APCA/WCAG readout. The route is deleted; its code is in 73bdce9. The color roles themselves came in 03e9987.

| Direction | Idea | Its cost, as presented | Code |
|---|---|---|---|
| **Paper** (picked) | Printed contract in ink on warm paper, the tool in graphite, one yellow highlighter, no colored accent. A suggestion is outlined, a decision is filled. | The weakest call to action of the three. Required and decided share one fill. Muted and faint converge. Dark mode needs its own night paper. | 73bdce9 |
| **Instrument** | A cool gray tool around a white document. One blue accent for everything the machine offers or has selected: suggestion, open note, focus, progress, cited words. Decisions are black. | The least memorable, and blue is the SaaS default. Amber flag dots had to darken to pass 3:1 on gray. The blue highlight reads like a text selection. | 73bdce9 |
| **Verdict** | Color says what the rule found. Four status hues travel with each rule: dot, label, the open note's edge, Queue's strip, the not-found box and the highlight on its words. Everything else is black on white. | Five hues to keep apart. The highlight changes color by rule. Suggested and decided are both black, so only the chip tells them apart. | 73bdce9 |

"Now", the unstyled look, sat in the picker for comparison and failed 9 pairs:
- The faint gray (3.2:1) on § numbers and eyebrows.
- The quote-check lines on the excerpt ground.
- Undecided flags in Queue's strip (1.46:1).
- Its error red was the flag color.

## Open items

Adi's values stand as they are. Each item says what still holds and what the smallest change would be if he wants one.

### 1. The error red shares hue 32 with flagged and not found

The brief for this round said errors get their own red that is never a status hue. Adi's values put the error at the same hue as flagged and not found.
- **How close they are:** the error is a little darker and stronger (`oklch(0.47 0.178 32)` against the flag text's `oklch(0.5 0.13 32)`). In practice it reads as the same color.
- **When it shows:** an error is a quote that fails the word-for-word check. No saved run has one, so nothing on screen today shows an error.

What still tells an error from a flag when one happens:
- **Words.** The quote-check line says "Not found word for word in §8.1: …", with no check mark. A verified quote shows a check in graphite. The rule's own label becomes "Needs your judgment".
- **The chip.** "Needs your judgment" is a filled chip, red on a pale red wash. Status colors never appear as a filled chip. They only appear as dots, rings, the state label's text and the open note's edge.

What no longer helps, or now misleads:
- **The rule list.** A rule with a failed quote gets a hollow ring in the flag color, the same mark as Not found. Nothing in the rule list tells "this quote failed the check" from "no clause found".
- **Same words, same red.** The quote-check failure says "Not found word for word" in the red used for the "Not found" state.

**Smallest fix:** move only the error's hue, two values, 30° away from the status hues.
- `--color-error: oklch(0.47 0.178 2)` and `--color-error-wash: oklch(0.96 0.02 2)`, a crimson.
- Contrast stays where it is: Lc 82, 79 and 76, and 7.3, 7.0 and 6.7:1 on the surface, the excerpt and the wash.
- Both values are inside sRGB, and the report's hue warning clears.
- The other way round is to move flagged and not found away from the error. That changes more, including a hue Adi chose.

### 2. Flagged and not found share a color, and so do passed and passed with a dependency (shapes tell them apart since Dec 10)

**Flagged vs not found:**
- The dot is filled for flagged and a 2px ring for not found.
- The open note and Queue's card say "Flagged" or "Not found".
- In Margin, not-found rules sit in the "Not in this contract" box above the contract, not beside a clause.
- Queue's excerpt says "No matching clause" for a not-found rule.
- Queue's strip doesn't separate them: undecided flags of both kinds are the same gray, as before.

**Passed vs passed with a dependency:**
- The dot is filled for passed and a ring for passed with a dependency.
- Closed notes say "Passed" or "Passed*".
- The label reads "Passed, depends on Exhibit B (not uploaded)".
- The decision area says "Ask the vendor for Exhibit B to confirm it".
- Queue's strip uses the same green for both.

**Color-blind readers.** Everywhere except the rule list, words say the state. The rule list (Margin's index from 1280 wide) has only a dot and the rule's title. There, filled flagged dots and filled passed dots differ only in hue: both are at L 0.6.

A simulation of full color blindness (Machado et al. 2009, distances in OKLab) shows how far apart they look:

| Vision | Flagged vs passed dot, ΔE | Lightness gap |
|---|---|---|
| Typical | 0.226 | 0.000 |
| Protanopia | 0.100 | 0.099 |
| Deuteranopia | 0.064 | 0.012 |
| Tritanopia | 0.285 | 0.007 |

For deuteranopia, the most common kind, the two filled dots are close to identical. So the rule list is not reliably readable for those readers: they can tell a ring from a dot, but not a flagged rule from a passed one. The old unstyled look had the same weakness (deuteranopia ΔE 0.082, lightness gap 0.044), so Paper didn't introduce it, but it doesn't fix it either.

**Smallest fix:** give the two families different lightness.
- Darken `--color-flag` and `--color-notfound` from L 0.6 to L 0.45, keeping hue 32 and chroma 0.15.
- Under deuteranopia that gives a 0.137 lightness gap (ΔE 0.151).
- The dots then reach 7.3–7.7:1.
- Lightening the passed dot instead doesn't work: at L 0.7 it falls to 2.3:1 on the page, below 3:1.
- A fix that doesn't depend on color at all would be a small check mark for passed rules in the rule list.

**Settled on Dec 10** ([the state icons](2026-12-09-dark-theme.md#the-state-icons-dec-10)). That fix that doesn't depend on color is what shipped. The dots are gone: every state is a filled Material Symbols icon in its ink, a flag for Flagged, an error mark for Not found, a check in a circle for Passed, and a check in a circle with a notch for Passed, depends. Flagged and passed now differ in shape, so a reader who can't tell their hues apart still can. The two pairs that share a color (item 2) differ in shape too. The color report still prints the inks' distances under each kind of color blindness, now noting the icons' shapes beside them.

### 3. Muted (L 0.44) and faint (L 0.45) are nearly the same

They're 0.01 apart in L, which nobody can see.

**Why they converged.** Faint is used for the 11px semibold capitals ("PLAYBOOK RULES", "STANDARD FIX, FROM THE PLAYBOOK") and the clause references in the missing-documents line. At 11px those need Lc 75, and on the sunken Explain ground that caps faint at about L 0.45. A faint that looks lighter than muted would fail contrast.

**Both roles stay, with Adi's values.** They're different jobs:
- **muted** is secondary sentences and numbers (23 uses: parties, missing documents, "· 95%", Close, key hints).
- **faint** is labels and references (6 uses).

On screen the difference between them now comes from size, weight and capitals, not color. Keeping the role means dark mode, or larger labels, can pull them apart again without sorting the call sites a second time.

**If Adi would rather merge them:** set every `text-faint` to `text-muted` (6 places), drop `--color-faint`, and faint's 0.45 becomes muted's 0.44.

## What it costs

- **The cue is in the ink, not the paper.** With the neutral at chroma 0.001, the page isn't warm paper any more. What separates the contract from the tool is the brown-black ink (hue 55) against graphite, plus the serif against the sans. The difference in ink color is small at body size.
- **The weakest call to action of the three.** The suggested decision is an ink outline on a light tint, next to two buttons with lighter outlines. Its weight comes from the darker border and the A key, not from a fill.
- **Required and decided share one fill** (`oklch(0.26 0.035 55)`): a Required tag and a decided chip look alike in kind.
- **The highlight's two strengths are close.** The other quotes (L 0.955) are hard to tell from the primary quote (L 0.92) when they sit in one clause: on Northwind's §6.1, the uptime rule's two quotes read as one yellow.
- **The three open items above.**
- **Light mode only** (until Dec 9: the dark theme followed these notes, see [Dark theme](2026-12-09-dark-theme.md)). Dark mode would need:
  - Neutrals mirrored, keeping hue 80.
  - The ink, status colors and error re-picked on their hues: text at the lowest L that clears about 6:1, dots nudged up to keep 3:1.
  - A dark, low-L tint for the highlight, with the contract's light ink on it.
  - The suggestion and decision fills inverted.
  - The same pair list run against it.
  - The header's `theme-color` (`#fbfbfa`, the surface) changed with the theme.
