# Margin's open note: dividers and button strokes

Dec 13, Adi's picks from `/proto/rule2` (deleted; code in ec0ee17 and 4ff3abf). Light mode, 768 and up; dark and phones unchanged.

## Picked

| What | Value | Role |
| --- | --- | --- |
| The open note's dividers in Margin (between rows, `divider-from-value`, over the buttons) | oklch(0.935 0.001 80) in light, 1.21:1 on the note's white (was `line`, 0.9, 1.35:1); dark unchanged, 0.269 | `note-divider`, set as the phone's note does it: `[--color-line:var(--color-note-divider)]` on Margin's open note |
| The contract's clause hairlines | unchanged, `hairline`, oklch(0.922 0 0) | — |
| The stroke of Margin's open note's decision buttons that aren't recommended | oklch(0.88 0.001 80) in light, 1.44:1, Lc 20.9 on the note's white (was `btn-border`, 0.78, 2.00:1); dark unchanged, 0.37 | `btn-border-note` (`BTN_OTHER` in `flag-box.tsx`) |

- **Why two new roles:** `note-rule`, the phone note's divider, is 0.32 in dark, against `line`'s 0.269 in Margin, so pointing Margin's note at it would have changed dark. `note-divider` is `note-rule`'s value in light and `line`'s in dark. `btn-border` can't change everywhere either: the phone note's decision buttons and the dismissal reasons read it. `btn-border-note` is 0.88 in light and `btn-border`'s 0.37 in dark.
- **Unchanged:** the hover border (`btn-border-hover`), the dismissal reasons (`btn-border`), the clause hairlines.
- **The color report** lists both new roles as decorative, with their numbers, next to `note-rule`: a divider separates without carrying meaning, and a decision button is named by its label, so its stroke isn't the only thing that marks it as a control (WCAG 1.4.11 asks 3:1 of a boundary only when it's needed to identify the control). `btn-border` itself was never in the report.

## Set aside

- **A**, today: the open note's dividers in `line` (0.9).
- **C**: B plus the clause hairlines in `note-rule` (0.935, from today's 0.922).
- The sliders' other values: the dividers could go anywhere from 0.80 to 0.98, the stroke from 0.50 to 0.95.

## Costs

- The open note's rows are separated by a lighter line (1.21:1 against 1.35:1), and the decision buttons that aren't recommended read more as text in a faint pill (1.44:1 against 2.00:1; under 3:1 in both themes, as before). The recommended button (its tint and outline) and a chosen one (filled) stand further apart from the others.

## The phone note's buttons too (Adi, from `/proto/rule3`, deleted; code in 3ca9540)

Light mode, phones only; dark, tablet and desktop unchanged. Option B: the phone note's decision buttons that aren't recommended take the same stroke, `btn-border-note`, oklch(0.88 0.001 80), 1.44:1, Lc 20.9 on the note's white (was `btn-border`, 0.78, 2.00:1). One role serves both notes now: `BTN_OTHER` in `flag-box.tsx` reads `btn-border-note` in both modes (the Margin-only `BTN_OTHER_NOTE` is gone). The hover border (`btn-border-hover`) and the dismissal reasons (`btn-border`) are unchanged; `btn-border` is now read only by the dismissal reasons. Set aside: A, today's 0.78 on the phone.

## The contract's dividers in Margin (Dec 13, /proto/rule4)

Adi's pick, option B of `/proto/rule4` (branch `refine`; the prototype is in commit 01083fe, now deleted), light, 768 and up: the contract's dividers in Margin, the clause hairlines (the only lines the contract draws there: none under the parties line, none inside a run), take `note-divider`, oklch(0.935 0.001 80), the open note's dividers' color (were `hairline`, oklch(0.922 0 0)). On the page's white 1.21:1, Lc 10.3 (was 1.26:1, Lc 12.9); decorative in the color report, as before.

- **How:** Margin's contract column sets `--color-hairline` to `note-divider` (`[--color-hairline:var(--color-note-divider)]` in `margin.tsx`), the way the phone's sheet sets it to `sheet-hairline` and the open note sets `line` to `note-divider`. No role's value changed.
- **Dark unchanged:** `note-divider`'s dark value is `hairline`'s, oklch(0.269 0 0), so the hairlines are the same pixels. The phone's contract sheet keeps `sheet-hairline`. The open note's dividers stay `note-divider`.
- **`hairline`** now draws only /system's section lines in light; the color report lists the contract's clause hairlines in Margin as `note-divider` on the contract's white.
- **Set aside:** A, today's 0.922. Code in 01083fe.
