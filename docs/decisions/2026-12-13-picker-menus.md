# The contract menus

Dec 13. Tablet (768–1279) and phones (under 768); desktop unchanged.

## The tablet menu's overline (straight in, Adi's brief)

The header picker's menu opens with the same "Contracts" overline as the phone's bar menu: `CONTRACTS_HEADING` in `type-eyebrow` and `faint`, naming the listbox (`aria-labelledby`). The menu became a frame (`data-picker-menu="header"`: rounded-note, the card edge, 6px padding, `shadow-card`) holding the overline (`px-2.5 pt-2`) and the listbox (`mt-2`):

- the overline's text is in line with the rows' text, 17px inside the menu's outer edge (1 + 6 + 10);
- its text starts 15px below the outer edge (1 + 6 + 8, a row's own top padding), where a first row's text would;
- the first row starts 8px under it, the sidebar's gap from its heading to its list, as on phones.

The phone's frame is `data-picker-menu="bar"`.

## Picked (Adi, from `/proto/picker2`, deleted; code in f5c8610)

| What | Value | Role |
| --- | --- | --- |
| The chosen contract's company, tablet header menu and phone bar menu | 570 (was 600, `font-semibold`) | `--font-weight-menu-chosen` (`font-menu-chosen`), one role for both menus |
| The tablet menu's corners | 16px, unchanged | `rounded-note` |
| Its highlighted row's corners | 10px, unchanged | `rounded-[10px]` |

The other contracts' companies stay `font-medium` (500), and the sidebar's selected contract (desktop) keeps `font-medium`: it doesn't read the role.

The round read Acumin Variable's weight axis from the kit's faces in `document.fonts` in the browser, so 570 is a real instance on the axis, not a synthesized weight (`font-synthesis` is off). This cloud session can't reach the kit, so the axis wasn't read here.

## Costs

- The chosen company is now 70 above its neighbours' 500 instead of 100: a quieter mark of which contract is open. The row's highlight (`menu-active-tab`) still marks it when the menu opens.
- 570 is a weight only a variable font has: in the fallback sans (where the kit isn't allowed) it rounds to the nearest real weight.

## The highlighted row in light (Adi, from `/proto/picker3`, deleted; code in 510e506)

| What | Value | Role |
| --- | --- | --- |
| The contract menus' highlighted row (hovered, keyboard-active or chosen), tablet header menu and phone bar menu, light | oklch(0.96 0 0) (was 0.952 0.001 80, `sunken`'s value) | `menu-active-tab` (light value only; dark stays oklch(0.285 0 0)) |

The round's slider started at `excerpt`'s light ground (0.99 0 0) and kept its chroma and hue, so the pick is a pure gray, a little lighter than before. Only the menu rows read `menu-active-tab` (`contract-picker.tsx`; /system shows it, the color report checks it); `sunken` is its own role and is unchanged (pressed pills, the decided row, Explain).

Contrast on it (the color report's measures): the company (`ink`, 14px) Lc 95.0, 14.24:1 (was 93.4, 13.91:1); the title (`muted`, 12.25px) Lc 79.0, 6.91:1 (was 77.5, 6.75:1); the ground against the menu's white 1.12:1 (was 1.15:1), decorative.

**Cost:** the highlight is a shade fainter against the white menu (1.12:1 against 1.15:1), the only mark of which row is highlighted.

## The companies' colors (Dec 14, /proto/menu-titles)

Adi's picks from `/proto/menu-titles` (branch `refine`; the prototype is in commits 3f22155, 88d3ba8 and 8ffc135, now deleted), the tablet header menu and the phone bar menu, both themes; desktop's sidebar unchanged. The round started on the titles (the second line), which already matched the sidebar's (400 in `muted`); Adi meant the companies. Two roles, read only by the menus' rows:

| Role | Light | Dark |
|---|---|---|
| `menu-company` (the chosen contract's company) | oklch(0.3 0.001 80) | oklch(0.943 0 0), `ink`'s |
| `menu-company-other` (the others) | oklch(0.3 0.001 80) | oklch(0.88 0 0), `ink-2`'s, as the sidebar |

Both were `ink` (0.25 in light). Weights unchanged (570 chosen, 500 others); the titles unchanged (`muted`).

- **Contrast** (the color report, 71/71 pass in both themes): light, both 13.64:1, Lc 100.2 on the menu and 12.14:1, Lc 92.2 on the highlighted row; dark, the chosen 14.69:1, Lc 94.1 and 12.15:1, Lc 91.6, the others 12.09:1, Lc 81.1 and 10.00:1, Lc 78.7.
- **Cost:** in light the chosen company is told apart by its weight alone (570 against 500); in dark also by its lighter color.
- **How the round showed it:** the real menus held open above the review (`ContractPicker`'s `preview` prop, for /proto pages only), since from 1280 there's no picker and on a phone the card covered the menu.

## The tablet menu's width (Dec 21, /proto/picker-menu)

Adi's pick from `/proto/picker-menu` (branch `refine`; the prototype is in commit 2514915, now deleted), tablet only (the header's `ContractPicker`, `place="header"`, 768 to 1279).

- **Picked: 240px.** The menu (`[data-picker-menu="header"]`) is `w-(--picker-menu-w)`, the role `--picker-menu-w: 240px` in `app/globals.css`, still right-aligned to the pill, at least as wide as it (`min-w-full`) and at most the screen less 24px (`max-w-[calc(100vw-24px)]`).
- **Set aside: fit content** (`w-max`), as wide as the longest row: 204.91px on Northwind at 900 in the kit's fonts (Adi's measurement), 217.63px in the fallback fonts here. The slider ran from 160 to 420px; below fit content the rows' titles wrapped onto a second line (rows 58px to 78px tall), as the real menu would.
- **Checked** in the fallback fonts (the kit doesn't load in the cloud session), Chromium and WebKit, light and dark, at 768, 900 and 1279, with each of the six contracts chosen: the menu is 240px and right-aligned to the pill, and every row's company and title is on one line, nothing truncated, at least 22.4px to spare. In the kit's fonts the rows are narrower (fit content 204.91px on Northwind, so its longest row has about 35px to spare at 240); the chosen company's 570 against 500 changes a row by a pixel or so. Not checked in the kit's fonts in a browser from here.
- **Unchanged:** the phone's bar menu (as wide as the note: 366px at 390), the rows' padding, the overline, the corners.
- **Cost:** the menu no longer follows its content. A longer company or title would wrap at 240 instead of widening the menu.

## The tablet menu's width again (later on Dec 21, /proto/picker-width)

Adi's pick from `/proto/picker-width` (branch `refine`; the prototype is in commit fb1fe1e, now deleted), tablet only (744 to 1279 since the breakpoint moved).

- **Picked: 238px,** `--picker-menu-w: 238px` in `app/globals.css` (was 240). Everything else about the menu is unchanged: right-aligned to the pill, at least as wide as it, at most the screen less 24px.
- **The slider** ran from 180 to 360px on the real menu, held open in the real review, with the menu's width, the narrowest that fits and the gap after the longest row's text measured live.
- **The narrowest that keeps every title on one line is 205px** (Adi's reading on the page, in the kit's fonts; 217.7px in the fallback fonts here), so at 238 the longest row has about 33px to spare. Below it the titles wrap.
- **Neither limit takes over in that range:** the widest pill (Greenhouse's, about 151px) is under 180, and the screen less 24px is at least 720.
- **Cost:** as before, the menu doesn't follow its content, so a title longer than today's by more than about 33px would wrap.
