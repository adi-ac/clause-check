# Switching contracts from the sidebar (Dec 21)

**Asked by:** Adi, from `/proto/sidebar` (deleted). **Where:** Margin's sidebar (`ContractsNav`), from 1280 wide, both themes. Tablet's header picker and phones are unchanged.

## Picked

- **Hover on an unselected contract: Today.** Only the text darkens (`hover:text-ink`); no ground, edge or shadow.
- **The switch: Content only + glide,** the glide 220ms on `--ease-theme`, cubic-bezier(0.645, 0.045, 0.355, 1).
  - The header and the sidebar stay still. The contract and notes columns fade out over `--motion-switch-out` (150ms), the next contract comes in at the top while they're hidden, and they fade in over `--motion-switch-in` (220ms), both on `--ease-fade`.
  - With the fade-out, the selected card glides from the old row to the new one over `--motion-glide` (220ms) on `--ease-theme`, as the theme switch's chosen pill does. The card (surface, card-edge, shadow-card, rounded-contract, its 4px outward growth) is one aria-hidden layer. A copy of the rows in the selected text style (the selected row's weight and ink) is clipped to it and moves with it. The real rows stay underneath, drawn unselected while it glides, and keep their links, aria-current and focus.
  - A click mid-switch goes on to the newest row from where things are: the card from where it is, the columns from their current opacity. Nothing queues.
  - Reduce motion: the card jumps, and the columns fade over `--motion-switch-fade` (150ms) each way.
  - At the end the real selected card draws exactly where the layer landed, in the same task as the layer goes.

## How it's built

- `app/review/contract-switch.ts`, like `note-motion.ts`.
  - **The click.** A plain click on a row (or Enter on it) in `ContractsNav` calls `switchContract`; a modified or middle click, or a new tab, still follows the row's `?run=` link.
  - **Navigation.** The next contract is reached with the router (`router.push`, no reload). The controller waits until Margin's `[data-review-run]` names it.
  - **The selected row.** It moves at once through a small store (`pendingStore`, read with `useSyncExternalStore`), so React draws the selected row, and `aria-current`, on the clicked row.
- **The two layers** are fixed elements on `<body>`, outside React's tree, so the review's remount on the next contract can't take them mid-glide.
  - The card uses the real card's own classes.
  - The copy is the sidebar cloned, every row in the unselected geometry (so its text sits on the real rows' text to the pixel) with the selected text style, clipped to the card with `clip-path: inset(… round 12px)`.
  - The theme switch places its pill from sums of roles because its segments are fixed. The sidebar's rows aren't, so the layers are placed from the rows' measured boxes.
- **The CSS** is in `globals.css`.
  - `:root[data-contract-gliding]` draws the real selected row unselected while the layers draw it.
  - `:root[data-contract-switch] [data-switch-fade]` holds the new columns at 0 so they never show before they fade in.
  - `.contract-glide` places the layers.
- **Roles:** the timings are Motion roles read through `motionRoles()`: `--motion-switch-out`, `--motion-switch-in`, `--motion-switch-fade`, `--motion-glide`, with `--ease-fade` and `--ease-theme`. `/system#motion` lists them.
- **Only sidebar clicks animate.** A direct link, a reload, the landing card's transition (`page-transition.tsx`) and the browser's back are as they were.
- **Focus** goes where a navigation leaves it, as before: the row that had it goes with the old page.

## Set aside

- **Hovers:**
  - **Fill:** a quiet ground with the card's corners and no edge, `sunken`'s value in light and the menu rows' highlighted 0.285 in dark. In dark that ground was lighter than the selected card's #1a1a1a.
  - **Edge:** the card's 1px `card-edge` alone.
  - **Raised:** surface, card-edge and `shadow-card` at half its opacity. In dark, with shadows off, it looked the same as the selected card.
- **Switches:**
  - **Today (instant):** the next contract at once, at the top.
  - **Fade through the page:** the whole page out over `--motion-page-out` and in over `--motion-page-in`, as the review's way back to the landing page. The header and sidebar faded too.
  - **Content only:** today's pick without the glide.
  - **Content rises:** as Content only, the new columns rising 8px on cubic-bezier(0.23, 1, 0.32, 1).
- **The glide's other settings:** the panel's duration slider ran from 150 to 400ms (220 to start). The other curves offered were `--ease-fade`, cubic-bezier(0.32, 0.72, 0, 1), and cubic-bezier(0.23, 1, 0.32, 1).

## How it was judged

`/proto/sidebar` drew the real review screen on Northwind, held by the page so it controlled the swap. It had a picker for the hover (CSS keyed to `data-sb-hover` on `<html>`) and one for the switch (a capturing click listener on the sidebar's links), with sliders for Fill's ground in each theme, Raised's shadow strength, and the glide's duration and curve, plus Replay. Its code was on the `refine` branch only (79604aa, 0372e9d) and was deleted before merging.

## Checked

- **Widths, themes, switches:** at 1280 and 1440, Light and Dark: Northwind to Polytomic, Northwind to Trelica and back, two clicks 80ms apart, a click during the fade-in, and Enter on a focused row.
- **The handoff,** recorded every frame:
  - the layer and the real card agree within 0.05px;
  - no frame draws both, and none draws neither;
  - the copy's text sits on the real rows' text with 0px offset;
  - the header and the sidebar don't move.
- **Reduce motion:** no layer; the card jumps and the columns fade over 150ms.
- **Unchanged elsewhere:** tablet (1024, 834), phone (390) and desktop at rest are pixel-identical to main.

## What it costs

- **A switch is a client navigation now,** where it was a full page load. The page waits for the next contract's server render while the columns are hidden: on a slow connection, the blank between them lasts as long as the fetch. If the contract hasn't come in 10 seconds, the switch gives up and shows what's there.
- **Two layers outside React,** placed from measured boxes. If the sidebar moved during a glide they'd drift; it doesn't, because the sidebar is sticky at the header's height and the remount lands it in the same place.
