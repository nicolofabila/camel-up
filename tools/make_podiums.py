"""Draws the podium blocks. Run: python3 tools/make_podiums.py (needs Pillow)."""
from pathlib import Path
from PIL import Image
OUT = Path(__file__).resolve().parent.parent / 'public' / 'sprites'
hx = lambda s: tuple(int(s[i:i + 2], 16) for i in (0, 2, 4)) + (255,)
INK, CREAM = hx('201028'), hx('fff0d0')
# light, body, shade, deep shade
METAL = {1: ('fff0a0', 'f0b830', 'c88420', '945414'), 2: ('ffffff', 'b8bcd8', '8c8cb4', '605c88'), 3: ('ffd0a0', 'd08850', 'a86038', '743c28')}
CLOTH = {'red': ('e04038', '981c30'), 'blue': ('3878d0', '204888'), 'yellow': ('ffd850', 'c08018'), 'green': ('40a058', '206838'), 'pink': ('ff88c0', 'b84888'),
         'plum': ('7848b0', '482478'), 'teal': ('30a8a0', '187068'), 'crimson': ('c83050', '801838')}


def block(file, place, w, h, cloth, bw):
    light, body, shade, deep = map(hx, METAL[place])
    c, cd = map(hx, CLOTH[cloth])
    im = Image.new('RGBA', (w, h))
    p = im.load()

    def rect(x0, y0, x1, y1, col):
        for y in range(max(0, y0), min(h, y1 + 1)):
            for x in range(max(0, x0), min(w, x1 + 1)):
                p[x, y] = col
    # brick body, set in from the slabs
    rect(2, 4, w - 3, h - 1, INK)
    rect(3, 5, w - 4, h - 2, body)
    for y in range(5, h - 1):
        row, line = (y - 5) // 5, (y - 5) % 5
        for x in range(3, w - 3):
            joint = (x - 3 + (row % 2) * 5) % 10 == 9
            if line == 4 or joint: p[x, y] = shade
            elif line == 0: p[x, y] = light if (x + row * 3) % 7 < 4 else body
            if x > w - 9 and p[x, y] == body and (x + y) % 2: p[x, y] = shade     # dithered shadow side
            if x == w - 4: p[x, y] = deep
            if x == 3: p[x, y] = light
    # top and bottom slabs stick out
    for y0, y1 in ((0, 5), (h - 4, h - 1)):
        rect(0, y0, w - 1, y1, INK)
        rect(1, y0 + 1, w - 2, y1 - 1, body)
        rect(1, y0 + 1, w - 2, y0 + 1, light)
        rect(1, y1 - 1, w - 2, y1 - 1, shade)
    for x in range(4, w - 4, 5):
        rect(x, 2, x + 1, 3, deep)                                                # studs along the rim
    # banner with a swallow tail
    a, b = (w - bw) // 2, (w - bw) // 2 + bw - 1
    end, mid = h - 3 if h < 24 else h - 6, (a + b) / 2
    for y in range(4, end + 1):
        for x in range(a, b + 1):
            if end - y < 4 - abs(x - mid) * 4 / (bw / 2): continue                # the notch
            edge = x in (a, b)
            p[x, y] = INK if edge else CREAM if x in (a + 1, b - 1) else cd if (x + y) % 6 == 0 else c
    rect(a - 1, 3, b + 1, 4, INK)
    # diamonds run down the longer banners
    for y in range(22, end - 7, 9):
        for dy in range(-3, 4):
            for dx in range(-3, 4):
                if abs(dx) + abs(dy) <= 3: p[round(mid) + dx, y + dy] = CREAM if abs(dx) + abs(dy) == 3 else light
    # the medal the number sits on
    for y in range(4, 17):
        for x in range(w):
            d = ((x - mid) ** 2 + (y - 10) ** 2) ** .5
            if d <= 6.4 and y < h: p[x, y] = INK if d > 5.5 else shade if d > 4.6 and x + y > mid + 10 else light if d > 4.6 else CREAM
    im.save(OUT / file)


for camel in ('red', 'blue', 'yellow', 'green', 'pink'):
    block(f'leg1-{camel}.png', 1, 56, 24, camel, 29)
    block(f'leg2-{camel}.png', 2, 40, 19, camel, 23)
block('podium1.png', 1, 58, 58, 'crimson', 23)
block('podium2.png', 2, 58, 42, 'plum', 21)
block('podium3.png', 3, 58, 30, 'teal', 19)

# the rain cloud that follows whoever came last
cloud = """
......aaaa..........
....aabbbbaa..aaa...
...abbwwbbbbaabbba..
.aabwwbbbbbbbbbbbba.
abbbbbbbbbbbbbbbbbba
abbbbbbbdbbbbbbdbbba
.addbbddddbbdddddda.
..aaaaaaaaaaaaaaaa..
""".split()
PAL = {'a': INK, 'b': hx('8890b8'), 'w': hx('c8d0e8'), 'd': hx('606890')}
im = Image.new('RGBA', (20, 8))
for y, r in enumerate(cloud):
    for x, ch in enumerate(r):
        if ch != '.': im.putpixel((x, y), PAL[ch])
im.save(OUT / 'cloud.png')
