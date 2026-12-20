"""Regenerate the local Mapzen terrain grid. Requires NumPy, Pillow, Shapely 2.1+ and curl."""
import base64
import concurrent.futures
import io
import json
from urllib.parse import urlencode

from pathlib import Path
import subprocess

import numpy as np
import shapely as sh
from shapely.geometry import shape
from PIL import Image

# Invert src/data/geo.ts on a 10 m grid, including a margin for the outline.
theta, lat = np.deg2rad([29, 40.7829])
w = np.sqrt(1 - 6.69437999014e-3 * np.sin(lat)**2)
z, x = np.mgrid[-205:218, -48:49] * 10
east = x*np.cos(theta) - z*np.sin(theta)
north = -x*np.sin(theta) - z*np.cos(theta)
lon = np.deg2rad(-73.9654) + east*w/(6378137*np.cos(lat))
phi = lat + north*w**3/(6378137*(1-6.69437999014e-3))
scale = 256 * 2**15 / 2
u = scale * (1 + lon/np.pi) - 0.5
v = scale * (1 - np.arcsinh(np.tan(phi))/np.pi) - 0.5
tx, ty = int(u.min()//256), int(v.min()//256)
cols, rows = int((u.max()+1)//256)-tx+1, int((v.max()+1)//256)-ty+1
grid = np.zeros((rows*256, cols*256))


def fetch(pair):
    i, j = pair
    url = f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/15/{tx+i}/{ty+j}.png'
    raw = subprocess.check_output(['curl', '-fsSL', '--retry', '2', '--max-time', '20', url])
    rgb = np.asarray(Image.open(io.BytesIO(raw)), dtype=float)
    grid[j*256:(j+1)*256, i*256:(i+1)*256] = rgb @ [256, 1, 1/256] - 32768


with concurrent.futures.ThreadPoolExecutor(6) as pool:
    list(pool.map(fetch, [(i,j) for i in range(cols) for j in range(rows)]))

u -= tx*256
v -= ty*256
a, b = u.astype(int), v.astype(int)
du, dv = u-a, v-b
h = (1-dv)*((1-du)*grid[b,a]+du*grid[b,a+1])+dv*((1-du)*grid[b+1,a]+du*grid[b+1,a+1])
print(h.shape, h.min(), h.max())
assert h.min() >= 0 and h.max() < 63.75

root = Path(__file__).resolve().parents[1]
# NYC Planimetric Database, Hydrography. Exclude narrow streams and fountains.
url = 'https://data.cityofnewyork.us/resource/pjs3-c3z5.geojson?' + urlencode(
    {'$where': 'within_box(the_geom,40.801,-73.985,40.763,-73.946)'})
hydro = json.loads(subprocess.check_output(['curl', '-fsSL', '--retry', '2', url]))


def project(coords):
    e = np.deg2rad(coords[:,0]+73.9654)*6378137*np.cos(lat)/w/10
    n = np.deg2rad(coords[:,1]-40.7829)*6378137*(1-6.69437999014e-3)/w**3/10
    return np.column_stack((e*np.cos(theta)-n*np.sin(theta), -e*np.sin(theta)-n*np.cos(theta)))


park = sh.transform(shape(json.loads((root/'public/data/park.json').read_text())['geometry']), project)
samples = sh.points(x/10, z/10)
water = []
for feature in sorted(hydro['features'],key=lambda f: f['properties']['source_id']):
    for lake in sh.transform(shape(feature['geometry']), project).geoms:
        if lake.area < 35 or not park.contains(lake.representative_point()):
            continue
        lake = lake.simplify(.12)
        distance = sh.distance(lake, samples)
        level = np.median(h[distance == 0])
        # Smooth the transition from a level water surface to the banks.
        mix = np.clip((distance-1.5)/1.8,0,1)
        h = level*(1-mix)+h*mix
        rings = [np.round(np.array(r.coords)[:-1], 3).tolist() for r in [lake.exterior,*lake.interiors]]
        water.append(dict(level=round(level*4), rings=rings))
print(len(water), [l['level']/4 for l in water])

# Keep the interior as runs of complete grid cells. Only the narrow rim
# between the regular grid and the official outline needs custom triangles.
cells = sh.box(x[:-1,:-1]/10,z[:-1,:-1]/10,x[1:,1:]/10,z[1:,1:]/10)
sh.prepare(park)
inside = sh.covers(park, cells)
runs = []
for row,line in enumerate(inside):
    ends = np.flatnonzero(np.diff(np.r_[False,line,False]))
    runs.extend([[row,int(i),int(j)] for i,j in ends.reshape(-1,2)])
rim = park.difference(sh.coverage_union_all(cells[inside]))
triangles = sh.constrained_delaunay_triangles(rim)
assert abs(triangles.area + inside.sum() - park.area) < .001
vertices = np.array([np.array(t.exterior.coords)[:3] for t in triangles.geoms])
points, ids = np.unique(vertices.reshape(-1,2),axis=0,return_inverse=True)
encoded = base64.b64encode(np.rint(h*4).astype('uint8').tobytes()).decode()
data = dict(heights=encoded, runs=runs, rim=points.round(4).tolist(), indices=ids.tolist(), water=water)
(root/'src/data/terrain.json').write_text(json.dumps(data,separators=(',',':'))+'\n')
