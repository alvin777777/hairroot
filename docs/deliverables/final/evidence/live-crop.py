# Crops tall full-page shots for the Final report. Keeps: the capture banner (moved to the top if the
# page was scrolled when it was drawn), the page header, every red-outlined box in full (found from its
# top edge and followed down its left edge), and the footer. Cuts are marked with a grey band.
# Originals in final-shots/ are not changed.
import sys
from pathlib import Path
from PIL import Image, ImageDraw

src, dst = Path(sys.argv[1]), Path(sys.argv[2])
dst.mkdir(exist_ok=True)
RED, BLUE = (220, 53, 69), (11, 94, 215)
near = lambda c, t: all(abs(c[i] - t[i]) < 40 for i in range(3))
HEADER, FOOTER, BAND = 330, 130, 34

for p in sorted(src.glob("*.png")):
    im = Image.open(p).convert("RGB")
    w, h = im.size
    if h <= 1400:
        im.save(dst / p.name); continue
    px = im.load()
    count = lambda y, t: sum(1 for x in range(0, w, 4) if near(px[x, y], t))
    banner = [y for y in range(h) if count(y, BLUE) > (w // 4) * 0.6]
    boxes, y = [], 0
    while y < h:
        if count(y, RED) > 40:  # top edge of a box
            x0 = next(x for x in range(w) if near(px[x, y], RED))
            end = y
            while end + 1 < h and any(near(px[x, end + 1], RED) for x in range(max(0, x0 - 10), x0 + 5)): end += 1
            boxes.append([max(0, y - 60), min(h, end + 30)])
            y = end + 1
        else:
            y += 1
    keep = [[0, HEADER]] + boxes + [[h - FOOTER, h]]
    keep.sort(); merged = []
    for a, b in keep:
        if merged and a <= merged[-1][1] + 20: merged[-1][1] = max(merged[-1][1], b)
        else: merged.append([a, b])
    head = []
    if banner and banner[0] > HEADER:  # the fixed banner was drawn at the scroll position
        head.append(im.crop((0, banner[0], w, banner[-1] + 1)))
        merged[0][0] = len(banner)  # skip the blank padding the banner left at the top
    parts = head + [im.crop((0, a, w, b)) for a, b in merged]
    out_h = sum(x.height for x in parts) + BAND * (len(merged) - 1)
    out = Image.new("RGB", (w, out_h), (255, 255, 255)); d = ImageDraw.Draw(out); y0 = 0
    for i, part in enumerate(parts):
        if i > len(head):
            d.rectangle([0, y0, w, y0 + BAND], fill=(222, 226, 230))
            d.text((w // 2 - 110, y0 + 10), "... unrelated rows cropped ...", fill=(73, 80, 87)); y0 += BAND
        out.paste(part, (0, y0)); y0 += part.height
    out.save(dst / p.name)
    print(p.name, h, "->", out_h, "banner", banner[:1], merged)
