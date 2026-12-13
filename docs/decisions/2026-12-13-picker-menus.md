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
