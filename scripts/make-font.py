"""Makes `zeus-sans-*.woff2` from Hubot Sans: the bar inside of the zero is taken out.

Next to numbers it reads as if they were crossed out. The licence reserves the name "Hubot" for the
original, so the changed font has a name of its own.

    python scripts/make-font.py <folder with hubot-sans-latin(-ext)-wght-normal.woff2>

Needs: fonttools, brotli
"""

import sys
from array import array
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.ttLib.tables import ttProgram
from fontTools.ttLib.tables._g_l_y_f import GlyphCoordinates

source = Path(sys.argv[1])
target = Path(__file__).parent.parent / "extension/frontend/src/themes/ember/fonts"


def zeros(font):
    """The zero itself and the one with a fixed width, which the panel uses for running numbers."""
    names = {"zero"}
    gsub = font["GSUB"].table
    for record in gsub.FeatureList.FeatureRecord:
        if record.FeatureTag != "tnum":
            continue
        for index in record.Feature.LookupListIndex:
            for table in gsub.LookupList.Lookup[index].SubTable:
                mapping = getattr(getattr(table, "ExtSubTable", table), "mapping", {})
                names.add(mapping.get("zero", "zero"))
    return names


def open_zero(font, name):
    glyph = font["glyf"][name]
    # Read first: the deltas can only be decoded while the glyph still has all of its points.
    variations = list(font["gvar"].variations[name])
    for variation in variations:
        variation.coordinates  # noqa: B018
    total = len(glyph.coordinates)
    if glyph.numberOfContours != 3:
        raise SystemExit("The zero is not built from three outlines, look at it first.")

    keep = glyph.endPtsOfContours[1] + 1
    glyph.coordinates = GlyphCoordinates(list(glyph.coordinates)[:keep])
    glyph.flags = array("B", list(glyph.flags)[:keep])
    glyph.endPtsOfContours = glyph.endPtsOfContours[:2]
    glyph.numberOfContours = 2
    glyph.program = ttProgram.Program()
    glyph.program.fromBytecode(b"")
    for variation in variations:
        variation.coordinates = variation.coordinates[:keep] + variation.coordinates[total:]
    font["gvar"].variations[name] = variations
    glyph.recalcBounds(font["glyf"])


for part in ("latin", "latin-ext"):
    font = TTFont(source / f"hubot-sans-{part}-wght-normal.woff2")
    if part == "latin":
        for name in zeros(font):
            open_zero(font, name)
    for record in list(font["name"].names):
        if record.nameID in (0, 7, 8, 9, 10, 11, 12, 13, 14):
            continue  # Copyright, authors and licence stay as they are.
        name = record.toUnicode().replace("Hubot", "Zeus")
        font["name"].setName(name, record.nameID, record.platformID, record.platEncID, record.langID)
    font.flavor = "woff2"
    font.save(target / f"zeus-sans-{part}-wght-normal.woff2")
    print(part, font["name"].getDebugName(4))
