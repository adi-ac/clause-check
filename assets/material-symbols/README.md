# Material Symbols Rounded, the source of the icons at weights no static file has

`ms-rounded-8.woff2` is a subset of Material Symbols Rounded's variable font, from the npm package
[material-symbols](https://www.npmjs.com/package/material-symbols) 0.50.0 (`material-symbols-rounded.woff2`), by
Google, under the Apache License 2.0 (`LICENSE`, the package's own copy).

It keeps eight glyphs (desktop_windows, light_mode, dark_mode, description, expand_all, collapse_all, chevron_left,
chevron_right) and one axis, weight (100 to 700), with fill 0, grade 0 and optical size 48 pinned. The app's
other icons come from the static `@material-symbols/svg-*` packages, whose paths are this font's at optical size
48, so a path drawn from it matches theirs. It's 2.5KB. `scripts/icons/subset.py` makes it.

The app doesn't load the font. `scripts/icons/extract.py <weight> <icon…>` prints each glyph's outline at that weight
as SVG path data in the packages' 960-unit box (viewBox `0 -960 960 960`), and the paths go into
`app/review/icons.ts`. The phone's bottom bar icons are weight 320 this way (Dec 11, `BAR_PATHS`). At weight 400 the
script's paths draw what `@material-symbols/svg-400` draws: the font stores whole units, so a point can sit up to half
a unit (of 960) from the package's, about 0.01px at 19px.

Both scripts need `pip install fonttools brotli`.
