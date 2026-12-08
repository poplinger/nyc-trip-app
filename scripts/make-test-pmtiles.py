"""Make a small raster PMTiles file covering upper Manhattan, for tests only."""
import io, sys, math
from PIL import Image, ImageDraw
from pmtiles.writer import Writer
from pmtiles.tile import zxy_to_tileid, TileType, Compression

def deg2num(lat, lon, z):
    n = 2 ** z
    x = int((lon + 180) / 360 * n)
    y = int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n)
    return x, y

out = sys.argv[1]
S, W, N, E = 40.70, -74.02, 40.82, -73.93
tiles = []
for z in range(12, 16):
    x0, y1 = deg2num(S, W, z); x1, y0 = deg2num(N, E, z)
    for x in range(x0, x1 + 1):
        for y in range(y0, y1 + 1):
            im = Image.new('RGB', (256, 256), (20, 28, 48))
            d = ImageDraw.Draw(im); d.rectangle([0, 0, 255, 255], outline=(212, 175, 55)); d.text((8, 8), f"{z}/{x}/{y}", fill=(230, 230, 230))
            b = io.BytesIO(); im.save(b, 'PNG'); tiles.append((zxy_to_tileid(z, x, y), b.getvalue()))
tiles.sort()
with open(out, 'wb') as f:
    w = Writer(f)
    for tid, data in tiles: w.write_tile(tid, data)
    w.finalize({"tile_type": TileType.PNG, "tile_compression": Compression.NONE, "min_zoom": 12, "max_zoom": 15,
                "min_lon_e7": int(W*1e7), "min_lat_e7": int(S*1e7), "max_lon_e7": int(E*1e7), "max_lat_e7": int(N*1e7),
                "center_zoom": 14, "center_lon_e7": int(-73.975*1e7), "center_lat_e7": int(40.78*1e7)}, {"attribution": "test tiles"})
print(len(tiles), "tiles")
