# Corner smoothing

Dec 13, Adi's pick from `/proto/smooth` (deleted; code in 51e2dcc), every breakpoint: **off**. Every corner stays today's plain circular corner. Production never ran the smoothing, so nothing changes.

## Set aside

Figma-style corner smoothing (60% by default, with a 0–100% slider) on every curved corner except pills and circles (`rounded-full`: the buttons, collapsed notes, picker, theme switch and its segments, and the bar's buttons stay round, since a superellipse would square a pill's ends). That covers the open note, the menus, the phone note, the sheet's top, the selected contract, the menu rows and the links' focus corners.

How it worked:

- **CSS `corner-shape: superellipse(k)`.** Chromium and WebKit draw `superellipse(K)` with the exponent 2^K (measured on a 200px corner: K 1 → 2.00, the circle; K 2 → 4.04, the `squircle` keyword).
- **Each radius × (1 + smoothing).** Figma's smoothing keeps the corner's circular arc in the middle and stretches the curve along each edge to (1 + smoothing) × the radius, so a match needs the bigger radius as well as the shape. At 60% the open note's 18/24px went to 28.8/38.4, the phone note and menus 24 → 38.4, the selected contract 12 → 19.2.
- **k fitted to Figma's curve** (figma-squircle's math, sampled, at the radius × (1 + s)): 0% → 1 (today's circle), 20% → 1.34, 40% → 1.58, **60% → 1.74** (worst gap 2.5% of the radius, 0.45px at 18px), 80% → 1.84, 100% → 1.94. Left free, the closest fit at 60% is 1.74 × the radius with `superellipse(1.96)`, almost the `squircle` keyword, 1.3% off.
- **All inside `@supports (corner-shape: superellipse(2))`**, scaling every radius from its role (or Tailwind's sizes, three fixed classes and the links' 2px), so a browser without `corner-shape` kept today's corners exactly: with the condition failing, the proto with smoothing on was pixel-identical to /review. Borders, inset strokes and shadows followed the shape natively; no clip-path or mask was needed.

## Browser support (Dec 13, 2026)

- Chrome and Edge 139+ draw it.
- Safari added `corner-shape` in 27.3 (beta since Dec 7, after Technology Preview 251); **Safari 26, including iOS 26, doesn't**, so it showed today's corners.
- Firefox has no stable support (Nightly work only).
- Playwright's WebKit 26.6 draws it, though it's newer than shipping Safari 26.

## Costs

None to production. The trade it avoided: the smoothing would have shown only in Chromium and Safari 27.3+, so the same screen would have had two corner styles across browsers, and the larger radii stopped the tablet menu's rows (10 → 16px) from being concentric with the menu's corners (16 → 25.6px).
