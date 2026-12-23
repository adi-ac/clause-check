# A pill's stroke on hover (Dec 23)

**Asked by:** Adi, from `/proto/note-hover` (deleted). **Where:** 744 and up, both themes, with a mouse or a trackpad. Phones have none of these pills, and a finger never hovers.

## Picked

Three pills take one stroke on hover: a closed note, the header's contract picker (744 to 1279) and Counsel Brief. It's a role of its own, `pill-hover`, in the `@theme` block and both dark blocks of `app/globals.css`:

| | Value | Was (`line-2`) | On the pill (`surface`) | Against the stroke at rest (`card-edge` over `surface`) |
|---|---|---|---|---|
| Light | oklch(0.85 0.001 80) | 0.8 0.001 80 | 1.58:1 (was 1.87:1) | 1.32:1 (was 1.56:1) |
| Dark | oklch(0.4 0 0) | 0.321 0 0 | 1.88:1 (was 1.37:1) | 1.41:1 (was 1.03:1) |

## Why

- **Dark:** `line-2` was 1.03:1 against the stroke at rest, so the hover hardly showed. Now it does.
- **Light:** the new stroke is softer than before, on purpose. The change from rest is now about the same in both themes (1.32:1 and 1.41:1).
- **A role of its own:** `line-2` also draws the phone sheets' handles, the disabled icons and `/run`'s rows on hover. They stay as they were.

## Unchanged

- The stroke at rest (`card-edge`), the pressed ground (`sunken`) and the focus ring.
- The 150ms ease-out on the stroke. All three pills already had it: the note and the picker by class, Counsel Brief in `.handoff-pill`'s own transitions, Reduce motion's included.
- The phone bar's contract picker, which has no stroke on hover.

`npm run color-report` prints both contrasts as decorative: the pill's icon, words and chevron say what it is, so the stroke isn't held to 3:1.

## How it was judged

`/proto/note-hover` showed the real review with a lightness slider per theme for the closed notes alone, both contrasts live beside it, and "Hold hover" to draw the stroke without a mouse. The picker and Counsel Brief kept `line-2` there. Adi chose to give all three the same stroke. Its code was on the `refine` branch only (47affa1) and was deleted before merging.

## What it costs

- In light the hover is quieter than it was: 1.32:1 against the stroke at rest, where it was 1.56:1.
- One more role to keep in step in both dark blocks.
