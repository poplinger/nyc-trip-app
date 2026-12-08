"""Small vector (MVT) PMTiles test file around the Upper West Side, using Protomaps layer names."""
import sys, math, gzip
import mapbox_vector_tile as mvt
from pmtiles.writer import Writer
from pmtiles.tile import zxy_to_tileid, TileType, Compression
def deg2num(lat, lon, z):
    n = 2 ** z; return int((lon+180)/360*n), int((1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n)
S,W,N,E = 40.76,-74.00,40.80,-73.95
tiles=[]
for z in range(12,15):
    x0,y1=deg2num(S,W,z); x1,y0=deg2num(N,E,z)
    for x in range(x0,x1+1):
        for y in range(y0,y1+1):
            layers=[{"name":"earth","features":[{"geometry":"POLYGON((0 0,4096 0,4096 4096,0 4096,0 0))","properties":{"kind":"earth"}}]},
                    {"name":"roads","features":[{"geometry":"LINESTRING(0 2048,4096 2048)","properties":{"kind":"major_road","name":"Test Ave"}},
                                                 {"geometry":"LINESTRING(2048 0,2048 4096)","properties":{"kind":"highway","name":"Test Hwy"}}]},
                    {"name":"water","features":[{"geometry":"POLYGON((0 0,600 0,600 4096,0 4096,0 0))","properties":{"kind":"water"}}]}]
            data=mvt.encode(layers, default_options={"y_coord_down":True})
            tiles.append((zxy_to_tileid(z,x,y), gzip.compress(data)))
tiles.sort()
with open(sys.argv[1],'wb') as f:
    w=Writer(f)
    for t,d in tiles: w.write_tile(t,d)
    w.finalize({"tile_type":TileType.MVT,"tile_compression":Compression.GZIP,"min_zoom":12,"max_zoom":14,
      "min_lon_e7":int(W*1e7),"min_lat_e7":int(S*1e7),"max_lon_e7":int(E*1e7),"max_lat_e7":int(N*1e7),
      "center_zoom":13,"center_lon_e7":int(-73.975*1e7),"center_lat_e7":int(40.78*1e7)},
      {"vector_layers":[{"id":"earth"},{"id":"roads"},{"id":"water"}]})
print(len(tiles),"vector tiles")
