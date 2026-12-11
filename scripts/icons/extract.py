"""Print SVG path data for icons at any weight, from assets/material-symbols/ms-rounded-8.woff2.

The static @material-symbols/svg-* packages only come in weights 100 to 700 in steps of 100; for a weight between
(320 for the phone's bottom bar, Dec 11) this instances the variable font at that weight and draws each glyph's
outline as an SVG path in the same 960-unit box, viewBox "0 -960 960 960", the font's y axis (up) flipped to SVG's
(down), so the path drops straight into app/review/icons.ts like the package's files. At weight 400 the output draws
the same shapes as @material-symbols/svg-400's non-fill files (checked by rendering both, Dec 11).

    pip install fonttools brotli
    python scripts/icons/extract.py 320 description expand_all collapse_all chevron_left chevron_right
"""
import sys

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

FONT = "assets/material-symbols/ms-rounded-8.woff2"
CODEPOINTS = {
    "desktop_windows": 0xE30C, "light_mode": 0xE518, "dark_mode": 0xE51C, "description": 0xE873,
    "expand_all": 0xE946, "collapse_all": 0xE944, "chevron_left": 0xE5CB, "chevron_right": 0xE5CC,
}


def fmt(n):
    s = f"{n:.2f}".rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s


weight = float(sys.argv[1])
font = instancer.instantiateVariableFont(TTFont(FONT), {"wght": weight})
cmap = font.getBestCmap()
glyphs = font.getGlyphSet()
for name in sys.argv[2:]:
    pen = SVGPathPen(glyphs, ntos=fmt)
    glyphs[cmap[CODEPOINTS[name]]].draw(TransformPen(pen, (1, 0, 0, -1, 0, 0)))
    print(f"{name}\t{pen.getCommands()}")
