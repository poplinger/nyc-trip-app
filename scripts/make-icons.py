"""App icons: a brass Art Deco setback tower on night navy."""
from PIL import Image, ImageDraw
NIGHT, BRASS, SEA = (19, 35, 63), (226, 188, 92), (99, 210, 198)
def icon(size, maskable=False):
    im = Image.new('RGB', (size, size), NIGHT); d = ImageDraw.Draw(im)
    s = size / 512; pad = 0.18 if maskable else 0.06
    cx = size / 2
    def box(w, top, bottom): d.rectangle([cx - w * s / 2, top * s, cx + w * s / 2, bottom * s], fill=BRASS)
    k = (1 - 2 * pad) ; o = pad * 512
    def r(w, t, b): box(w * k, o + t * k, o + b * k)
    r(220, 300, 470); r(160, 220, 300); r(110, 150, 220); r(64, 90, 150); r(14, 30, 90)
    for i, y in enumerate([330, 370, 410]):  # windows
        d.rectangle([cx - 70 * s * k, (o + y * k) * s, cx + 70 * s * k, (o + (y + 14) * k) * s], fill=NIGHT)
    d.ellipse([cx - 22 * s * k, (o + 185 * k - 22) * s, cx + 22 * s * k, (o + 185 * k + 22) * s], fill=SEA)
    return im
for size in (192, 512): icon(size).save(f'icons/icon-{size}.png')
icon(512, True).save('icons/maskable-512.png')
icon(64).save('icons/favicon.png')
print('icons done')
