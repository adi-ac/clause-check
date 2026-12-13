# Type: Drummond and Acumin

**Decided:** Dec 8, 2026, by Adi. **Status:** the app's type, in the type-role variables in `app/globals.css`. `/review` (Margin and Queue) and the home page use it. **Replaces** [Type: Timeless](2026-12-07-type-timeless.md) (Dec 7). The flag box it was picked in is [Flag box: Ledger](2026-12-08-flag-box-ledger.md).

## What was picked

Two variable families from Adi's Adobe Fonts kit `key4hws`. The structure is the same as Timeless: one serif for every word the contract says, and one sans for every word ClauseCheck says.

- **The contract:** Margin's contract, Queue's clause excerpt and neighbouring lines, and the full-contract sheet are set in Drummond Variable.
- **Everything ClauseCheck says:** the flag box, Queue's card, buttons, the sidebar, the quote-check lines, the header and the home page are set in Acumin Variable.

Adi's values, copied from the font picker on `/proto/note` (Ledger):

| Role | Font | Size / line height | Weight and style |
|---|---|---|---|
| Contract title (`type-title`, and `type-sheet-title` in the sheet's bar) | Drummond Variable | 34px / 1.1, −0.01em (unchanged) | 400 Regular |
| Parties line under the title | Acumin Variable (`type-ui`) | 14px | 400 Regular |
| Clause headings (`type-clause-head`) | Drummond Variable | 17.5px | 600 Italic, the font's own italic |
| Clause body (`type-clause`) | Drummond Variable | 17.5px / 1.6 | 400 Regular |
| § numbers (`type-ref`) | Drummond Variable, proportional lining figures | 17.5px, following the body; 13px in the sheet's 40px column (`type-ref-gutter`, unchanged) | 500; 600 for the clause the open rule cites |
| The § sign | Same as the § numbers | 1em, baseline +0em | Same as the § numbers |
| Box headings (`type-heading`, `type-heading-lg`) | Acumin Variable | 16px / 1.3, 22px / 1.2 (unchanged) | 600 |
| Box body, and all other tool text (`type-ui`) | Acumin Variable | 14px / 1.45 | 400 Regular |
| Box labels (`type-eyebrow`) | Acumin Variable | 11px caps, 0.06em | 600 |
| Buttons, tags | Acumin Variable | from the layout, 11px | 600 |

Roles the picker didn't cover moved to Acumin at the values they had: `type-small`, `type-tag`, `type-button`, `type-lede`. Neighbouring lines in Queue (`type-peek`) are Drummond at 12px.

**What changed in the code:**

- **Kit loading.** `app/layout.tsx` loads the kit's stylesheet (`https://use.typekit.net/key4hws.css`) and preconnects to `use.typekit.net` and `p.typekit.net`.
- **Fallbacks.** The roles name the kit's CSS families (`drummond-variable`, `acumin-variable`) with fallbacks: Georgia, then Times New Roman, then serif; and the system sans.
- **Timeless removed.** Timeless and its `next/font/local` setup are gone, along with its files (`app/fonts/`) and the STYL axis settings.
- **Keyboard roles removed.** `type-kbd` is gone, with the `kbd` and key-hint rules, because the app has no keyboard shortcuts now.

## Why

Adi set each slot himself, in the prototype's font picker, on the real review screen with the saved runs, once the Ledger flag box was settled. No reasons were recorded beyond the picks. Here is what the values do:

- **The same division as Timeless.** One serif carries the contract's words and one sans carries the tool's, so whose words are whose stays clear without color or boxes.
- **A larger contract.** The contract is at 17.5px against the tool's 14px, a larger step than Timeless's 15 against 14.
- **A real italic for the headings.** Clause headings use Drummond's own italic. Timeless Serif's slanted headings came from the browser slanting the upright.

## Tried and set aside

Everything below ran at `/proto/note` behind a variant picker. The route is deleted; its code is in the commits listed.

| Commit | What the picker offered |
|---|---|
| 8a2aafd | Six text slots, each with any family from Adi's whole Pangram Pangram collection or Timeless, and a weight and style. Files loaded only when previewed or picked, and each slot was checked for missing characters. |
| df98650 | Narrowed to Pangram's UI & body sans plus Timeless. Added the seven families of the Adobe Fonts kit `key4hws`: Drummond, Adobe Kis, Arno Pro, Adobe Aldine, Kepler 3, Source Serif 4 and Acumin. The kit's real weight ranges were read in the browser. A seventh slot covered the box labels. |
| 86db6fc | Adi's first picks as the defaults (Drummond and Acumin), and an eighth slot for the § numbers. |
| 6cb47e9 | A ninth slot for the § sign alone, which could be any of Pangram's 58 serifs. Size controls for clause headings and the clause body (14–20px), the body's line height, and a characters-per-line readout. § references inside the box's text went back to the box body's font. |

The Timeless decision it replaces, and the Pangram pairings tried before that, are in `2026-12-07-type-timeless.md`.

## What it costs

- **Long lines on desktop: first item for the layout step.**
  - At 17.5px the contract's line in Margin is long. At 1280 wide, the contract column measures 568px on the built `/review`. That is about 32em at 17.5px; Adi's picker readout put it well over 75 characters.
  - **Measured on Dec 8 in Adi's browser, in Drummond:** 85 characters a line at 1280 and 1440 (568px), 88 at 1024 (604px), 61 at 768 (416px). Adi kept this width (`2026-12-08-page-spacing-dividers.md`).
  - I couldn't measure it on Drummond from the cloud session. This cloud session can't reach `use.typekit.net` or the preview, so the number on the preview's fonts is still to be taken.
  - In the fallback serif (Liberation Serif, which has Times's metrics), one long paragraph set at the column's 568px averages about 78 characters a line (77–79 across the four contracts; `/proto/page` measures it live). An earlier figure here, 66, averaged clause by clause and counted every short clause's last line, so it ran low. Drummond sets a different width from Times, so either figure says nothing about Drummond's.
  - **To measure on the preview at 1280:** this console line gives the average characters per laid-out line over the visible contract:
    `[...document.querySelectorAll("main .type-clause")].reduce((a, e) => { const n = Math.round(e.offsetHeight / parseFloat(getComputedStyle(e).lineHeight)); return n > 2 ? [a[0] + e.textContent.length, a[1] + n - 0.5] : a; }, [0, 0]).reduce((c, l) => (c / l).toFixed(1))`
  - **The fix:** narrow the column (a `max-width` in `ch` on Margin's contract column, sized on Drummond's own `ch`). Don't shrink the type. Not fixed here.
- **The kit's allowed domains.** Adobe serves the kit only to the domains listed in it. When this was decided that was localhost and the `visual-note` preview. Adi added production, adi-clausecheck.vercel.app, before `visual-note` merged to main (PRs #4 to #7).
  - Any other host gets the fallbacks, including another branch's Vercel preview: Georgia, or Times on machines without it, for the contract, and the system sans for the tool.
  - In the fallbacks the italic clause headings, the weights and the line lengths all look different, so a deploy without the domain looks wrong without breaking anything.
- **A third party on every page.** The stylesheet and the fonts come from Adobe's servers (`use.typekit.net`, with `p.typekit.net` for Adobe's page-view count, which the license relies on).
  - Text waits for the fonts as the kit's font-display setting decides. Adobe's default lets the browser hold text invisible for up to about 3 seconds before it shows the fallback. The setting is in the kit, on fonts.adobe.com, not in this repository.
  - An offline or blocked visitor sees the fallbacks.
  - The kit's CSS is render-blocking in `<head>`.
- **Adobe Fonts terms.** The fonts are licensed for web use through Adi's Adobe subscription, while the kit is active. The deployed app depends on that subscription. The Timeless license check is no longer needed.
- **Unchecked from here.**
  - Drummond's glyph coverage, the Drummond italic face and the variable weights (500 and 600 on the § numbers, 600 italic on the headings) were checked in Adi's browser by the picker, not in this session.
  - `font-synthesis: none` stays app-wide, so if the kit ever lacked a face, the text would show upright or at the nearest weight rather than faked.
- **Pangram files in git history.** The picker's 593 Pangram files (32 MB, `public/proto-fonts/pp/`) are gone from the tree but remain in commits 8a2aafd through 6cb47e9, as well as in 4f79134 and 2663572. The Pangram EULA forbids making them public, so the public copy at launch must be a fresh history.

- **Dec 13, set aside:** a slider for the weight of Margin's open note's title (`type-box-title`, from 1280 wide), limited to Drummond Variable's axis as read from the kit in the browser (`/proto/title-weight`, deleted; code in d659ad7). Adi kept 600: no change.
