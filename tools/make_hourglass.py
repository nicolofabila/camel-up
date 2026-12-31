"""Draws the turn timer's hourglass strip. Run: python3 tools/make_hourglass.py (needs Pillow)."""
from pathlib import Path
from PIL import Image

N = 13                                   # each frame is 13x13, so it can turn on the spot
WOOD, GLASS, SAND, INK = (200, 120, 56, 255), (232, 240, 255, 255), (240, 184, 48, 255), (32, 16, 32, 255)
INNER = {2: 5, 3: 5, 4: 3, 5: 1, 6: 1, 7: 1, 8: 3, 9: 5, 10: 5}   # row: width inside the glass
TOP, BOTTOM = [2, 3, 4, 5], [10, 9, 8, 7]                        # rows in the order they empty / fill


def glass(step, steps=6):
    """Upright glass with step/steps of its sand run through."""
    im = Image.new('RGBA', (N, N))
    p = im.load()
    for y in (1, 11):
        for x in range(2, 11):
            p[x, y] = WOOD
    for y in (0, 12):
        for x in range(2, 11):
            p[x, y] = INK
    for y, w in INNER.items():
        a = 6 - w // 2
        p[a - 1, y] = p[a + w, y] = GLASS
        for x in range(a, a + w):
            p[x, y] = INK
    cells = lambda rows: [(x, y) for y in rows for x in sorted(range(6 - INNER[y] // 2, 7 + INNER[y] // 2), key=lambda x: abs(x - 6))]
    top, bottom = cells(TOP), cells(BOTTOM)
    gone = round(len(top) * step / steps)
    for c in top[gone:] + bottom[:gone]:
        p[c] = SAND
    if 0 < step < steps:
        for y in (5, 6, 7, 8):
            p[6, y] = SAND
    return im


frames = [glass(i) for i in range(7)]
frames += [frames[-1].rotate(-a, Image.NEAREST) for a in (45, 90, 135)]   # over it goes
strip = Image.new('RGBA', (N * len(frames), N))
for i, f in enumerate(frames):
    strip.paste(f, (i * N, 0))
strip.save(Path(__file__).parent.parent / 'public/sprites/hourglass.png')
print(len(frames), 'frames')
