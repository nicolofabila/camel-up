"""Draws the six quick reactions: little camel faces. Run: python3 tools/make_emotes.py (needs Pillow)."""
from pathlib import Path
from PIL import Image

OUT = Path(__file__).parent.parent / 'public/sprites'
hx = lambda s: tuple(int(s[i:i + 2], 16) for i in (0, 2, 4)) + (255,)
INK, FUR, LIGHT, DARK, WHITE = hx('201020'), hx('f0b848'), hx('ffdc80'), hx('b87028'), hx('ffffff')
RED, BLUE, PINK, ANGRY = hx('d02840'), hx('60b8f0'), hx('f07098'), hx('e87848')


def head(fur=FUR):
    """A 16x16 camel head from the front: tuft, ears and a wide muzzle."""
    im = Image.new('RGBA', (16, 16)); p = im.load()
    rows = {1: (6, 9), 2: (4, 11), 3: (3, 12), 4: (2, 13), 5: (2, 13), 6: (2, 13), 7: (2, 13), 8: (2, 13), 9: (1, 14), 10: (1, 14), 11: (1, 14), 12: (1, 14), 13: (2, 13), 14: (4, 11)}
    body = {(x, y) for y, (a, b) in rows.items() for x in range(a, b + 1)}
    body |= {(0, 3), (1, 3), (1, 4), (15, 3), (14, 3), (14, 4)}                       # ears
    for x, y in body:
        edge = any(q not in body for q in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)))
        p[x, y] = INK if edge else LIGHT if y >= 9 else fur
    for x, y in ((7, 0), (8, 0), (6, 1), (7, 1), (8, 1), (9, 1), (7, 2), (8, 2)): p[x, y] = DARK
    return im, p


def dots(p, colour, *cells):
    for c in cells: p[c] = colour


faces = {}
im, p = head(); faces['laugh'] = im          # eyes squeezed shut, big open mouth
dots(p, INK, (4, 7), (5, 6), (6, 7), (9, 7), (10, 6), (11, 7), *[(x, 10) for x in range(4, 12)], *[(x, 11) for x in range(4, 12)], *[(x, 12) for x in range(5, 11)])
dots(p, WHITE, *[(x, 10) for x in range(5, 11)]); dots(p, RED, *[(x, 12) for x in range(6, 10)]); dots(p, BLUE, (3, 8), (12, 8))
im, p = head(); faces['groan'] = im          # half-closed eyes, wavy mouth
dots(p, INK, *[(x, 6) for x in (4, 5, 6, 9, 10, 11)], (5, 7), (10, 7), (4, 12), (5, 11), (6, 11), (7, 12), (8, 12), (9, 11), (10, 11), (11, 12))
im, p = head(); faces['shock'] = im          # wide eyes, round mouth
for a in (4, 9): dots(p, WHITE, *[(a + i, y) for i in range(3) for y in (5, 6, 7)]); dots(p, INK, (a + 1, 6))
dots(p, INK, *[(x, y) for x in range(6, 10) for y in (10, 11, 12)]); dots(p, RED, (7, 12), (8, 12))
im, p = head(); faces['cry'] = im            # tears down both cheeks
dots(p, INK, (4, 6), (5, 6), (6, 6), (9, 6), (10, 6), (11, 6), (6, 11), (7, 10), (8, 10), (9, 11), (5, 12), (10, 12))
dots(p, BLUE, *[(x, y) for x in (4, 5, 10, 11) for y in (7, 8, 9)], (4, 10), (11, 10))
im, p = head(ANGRY); faces['rage'] = im      # brows down, gritted teeth
dots(p, INK, (3, 5), (4, 5), (5, 6), (6, 7), (12, 5), (11, 5), (10, 6), (9, 7), (4, 7), (11, 7), *[(x, y) for x in range(4, 12) for y in (10, 12)], (4, 11), (11, 11))
dots(p, WHITE, *[(x, 11) for x in range(5, 11)]); dots(p, INK, (7, 11), (9, 11))
im, p = head(); faces['love'] = im           # heart eyes
for a in (3, 9): dots(p, RED, (a, 5), (a + 1, 5), (a + 3, 5), (a, 6), (a + 1, 6), (a + 2, 6), (a + 3, 6), (a + 1, 7), (a + 2, 7)); dots(p, PINK, (a, 5))
dots(p, INK, (5, 11), (6, 12), (7, 12), (8, 12), (9, 12), (10, 11))
for name, im in faces.items(): im.save(OUT / f'emote-{name}.png')
print(len(faces), 'reactions')
