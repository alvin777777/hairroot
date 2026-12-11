# Crops tall full-page schedule shots to: banner+header, each red-highlighted region, and the footer.
# Cuts are marked with a grey band reading "… unrelated rows cropped …". Originals are kept.
import sys
from pathlib import Path
from PIL import Image, ImageDraw

src, dst = Path(sys.argv[1]), Path(sys.argv[2])
dst.mkdir(exist_ok=True)
RED = (220, 53, 69)
for p in sorted(src.glob("*.png")):
    im = Image.open(p).convert("RGB")
    if im.width > 1280:  # the live schedule page overflows (S3-D01); keep the 1280-px viewport width
        im = im.crop((0, 0, 1280, im.height))
    w, h = im.size
    if h <= 1400:
        im.save(dst / p.name); continue
    px = im.load()
    rows = [y for y in range(h) if sum(1 for x in range(0, w, 4) if all(abs(px[x, y][i] - RED[i]) < 30 for i in range(3))) > 40]
    groups = []
    for y in rows:
        if groups and y - groups[-1][1] <= 60: groups[-1][1] = y
        else: groups.append([y, y])
    keep = [[0, 330]] + [[max(0, a - 110), min(h, b + 110)] for a, b in groups] + [[h - 130, h]]
    keep.sort(); merged = []
    for a, b in keep:
        if merged and a <= merged[-1][1] + 20: merged[-1][1] = max(merged[-1][1], b)
        else: merged.append([a, b])
    band = 34
    out_h = sum(b - a for a, b in merged) + band * (len(merged) - 1)
    out = Image.new("RGB", (w, out_h), (255, 255, 255)); d = ImageDraw.Draw(out); y0 = 0
    for i, (a, b) in enumerate(merged):
        if i:
            d.rectangle([0, y0, w, y0 + band], fill=(222, 226, 230))
            d.text((w // 2 - 110, y0 + 10), "... unrelated rows cropped ...", fill=(73, 80, 87)); y0 += band
        out.paste(im.crop((0, a, w, b)), (0, y0)); y0 += b - a
    out.save(dst / p.name)
    print(p.name, h, "->", out_h, merged)
