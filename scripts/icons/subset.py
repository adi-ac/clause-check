"""Make assets/material-symbols/ms-rounded-8.woff2 from Material Symbols Rounded's variable font.

Source: the npm package material-symbols 0.50.0 (Google, Apache License 2.0; assets/material-symbols/LICENSE),
file material-symbols-rounded.woff2, axes FILL, GRAD, opsz and wght. This pins FILL 0, GRAD 0 and opsz 48 (the
settings of the @material-symbols/svg-* files the app's other icons come from: their paths are the font's at optical
size 48, checked Dec 11), keeps wght (100 to 700), and keeps only the eight glyphs the phone's theme switch and
bottom bar draw. About 2.5KB. (/proto/phone4 used a subset pinned at opsz 24, a slightly different drawing.)

    pip install fonttools brotli
    npm pack material-symbols@0.50.0 && tar -xzf material-symbols-0.50.0.tgz
    python scripts/icons/subset.py package/material-symbols-rounded.woff2 assets/material-symbols/ms-rounded-8.woff2
"""
import sys

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

# desktop_windows, light_mode, dark_mode, description, expand_all, collapse_all, chevron_left, chevron_right
CODEPOINTS = [0xE30C, 0xE518, 0xE51C, 0xE873, 0xE946, 0xE944, 0xE5CB, 0xE5CC]

src, out = sys.argv[1], sys.argv[2]
font = instancer.instantiateVariableFont(TTFont(src), {"FILL": 0, "GRAD": 0, "opsz": 48})
opts = subset.Options()
opts.flavor = "woff2"
opts.layout_features = []
opts.notdef_outline = False
opts.name_IDs = ["*"]
s = subset.Subsetter(opts)
s.populate(unicodes=CODEPOINTS)
s.subset(font)
font.save(out)
