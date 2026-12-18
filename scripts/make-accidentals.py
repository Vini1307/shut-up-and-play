"""Gera src/assets/fontes/acidentes.woff2 (site) e acidentes.ttf (imagens de Open Graph, que o satori lê): ♭ ♮ ♯ 𝄪 𝄫 da Noto Music, na altura das letras.

A Noto Music desenha os acidentes para a pauta: o ♯ desce um quarto da altura da fonte abaixo da
linha, e em "Dó♯" parecia solto. CSS não sobe um glifo de uma fonte só, por isso o arquivo. As
larguras são as mesmas. Licença da fonte: OFL 1.1, como a original.

    python3 -m venv /tmp/ft && /tmp/ft/bin/pip install fonttools brotli
    /tmp/ft/bin/python scripts/make-accidentals.py
"""

from pathlib import Path

from fontTools import subset
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "node_modules/@fontsource/noto-music/files/noto-music-music-400-normal.woff2"
TARGET = ROOT / "src/assets/fontes/acidentes.woff2"
TARGET_TTF = ROOT / "src/assets/fontes/acidentes.ttf"  # satori não lê woff2
ACCIDENTALS = "♭♮♯𝄪𝄫"
MIDDLE = 350  # metade da altura das maiúsculas da IBM Plex, em 1/1000

font = TTFont(SOURCE)
subsetter = subset.Subsetter(subset.Options(layout_features=[], hinting=False, name_IDs=["*"]))
subsetter.populate(text=ACCIDENTALS)
subsetter.subset(font)

glyphs, cmap = font.getGlyphSet(), font.getBestCmap()
raised = {}
for name in {cmap[ord(c)] for c in ACCIDENTALS}:
    box = font["glyf"][name]
    pen = TTGlyphPen(None)
    glyphs[name].draw(TransformPen(pen, (1, 0, 0, 1, 0, MIDDLE - round((box.yMin + box.yMax) / 2))))
    raised[name] = pen.glyph()
for name, glyph in raised.items():
    font["glyf"][name] = glyph

family = "Acidentes"
for record in font["name"].names:
    if record.nameID in (1, 4, 6, 16):
        record.string = family

TARGET.parent.mkdir(parents=True, exist_ok=True)
font.flavor = None
font.save(TARGET_TTF)
font.flavor = "woff2"
font.save(TARGET)
