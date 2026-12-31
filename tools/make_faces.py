"""Draws the nine player characters. Run: python3 tools/make_faces.py (needs Pillow)."""
from pathlib import Path
from PIL import Image
OUT = Path(__file__).resolve().parent.parent / 'public' / 'sprites'
hx = lambda s: tuple(int(s[i:i + 2], 16) for i in (0, 2, 4)) + (255,)
BASE = dict(k='201028', w='ffffff', y='f8c840', r='e04860')
# name: (a body, b light, d dark), then a 10x10 drawing. The outline is added automatically.
FACES = [
 ('fennec', 'e88840', 'fff0d0', 'a05020', "a........a aa......aa aba....aba abba..abba aaaaaaaaaa .aaaaaaaa. .akaaaaka. .bbbaabbb. ..bbkkbb.. ...bbbb..."),
 ('lizard', '58b050', 'd8f090', '286838', ".......... .yy....yy. .ykyaayky. .aaaaaaaa. aaaaaaaaaa aadaaaadaa akkkkkkkka .bbbbbbbb. ..bbbbbb.. ....rr...."),
 ('owl', '986040', 'f0d0a0', '603828', "a........a aa......aa aaaaaaaaaa awwwaawwwa awkwaawkwa awwwyywwwa aaaayyaaaa abaabbaaba .abbaabba. ..aaaaaa.."),
 ('cobra', '9058c0', 'e0b8f8', '583080', "...aaaa... ..aaaaaa.. .aykaakya. aaaaaaaaaa adaabbaada addabbadda .adabbada. ..aarraa.. ...arra... ....rr...."),
 ('beetle', '3890d8', 'a8e0ff', '205898', "k........k .k.kkkk.k. ..kwkkwk.. ..kkkkkk.. .aaaddaaa. abbaddabba abaaddaaba aaaaddaaaa .aaaddaaa. ..aaddaa.."),
 ('tortoise', '789838', 'c8d870', '486020', "...dddd... .ddaddadd. ddaaddaadd daaddddaad dbbbbbbbbd .bbbbbbbb. .bkbbbbkb. .bbbbbbbb. .bbkkkkbb. ..bbbbbb.."),
 ('mouse', 'b0a0b0', 'f8b8c8', '786878', ".aa....aa. abba..abba abba..abba .aaaaaaaa. .aaaaaaaa. .akaaaaka. .aaaaaaaa. ..awwwwa.. ...wrrw... ....ww...."),
 ('scorpion', 'd84848', 'ff9880', '902838', "...yaaa... ......aa.. .......aa. aa.....aa. a.a...aaa. aaaaaaaaa. .akaakaaa. .aaaaaaaa. a.a.aa.a.a .........."),
 ('cactus', '40a878', '98e8b0', '207050', "....rr.... ...raar... ...aaaa.a. a..abaa.a. a.akaaka.a aaaaaaaaaa ..aabbaa.. ..aakkaa.. ..aaaaaa.. ..dddddd.."),
]
for i, (name, a, b, d, art) in enumerate(FACES):
    rows = art.split()
    assert len(rows) == 10 and all(len(r) == 10 for r in rows), name
    pal = {k: hx(v) for k, v in {**BASE, 'a': a, 'b': b, 'd': d}.items()}
    px = {(x + 1, y + 1): pal[c] for y, r in enumerate(rows) for x, c in enumerate(r) if c != '.'}
    im = Image.new('RGBA', (12, 12))
    for x, y in px:
        for q in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)): im.putpixel(q, pal['k'])
    for q, c in px.items(): im.putpixel(q, c)
    im.save(OUT / f'face-{i}.png')
