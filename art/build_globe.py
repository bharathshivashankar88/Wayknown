"""Builds public/art/globe.json from Natural Earth's India-view file, so India has its official border.
  python3 art/build_globe.py ne_10m_admin_0_countries_ind.geojson
Get the file from github.com/nvkelso/natural-earth-vector (geojson folder). Needs shapely 2.1 or newer."""
import json, os, sys
import shapely
from shapely.geometry import shape, Polygon

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'public/art/globe.json')
FINE = {'IN', 'PK', 'CN', 'NP', 'BT', 'BD', 'LK', 'MM', 'AF'}
iso, shapes = [], []
for f in json.load(open(sys.argv[1]))['features']:
    p = f['properties']
    if p['ADMIN'] == 'Antarctica': continue
    code = p.get('ISO_A2_EH') or p['ISO_A2']
    iso.append(code if code and code != '-99' else p['ADM0_A3'])
    shapes.append(shapely.make_valid(shape(f['geometry'])))
# neighbours are simplified together, so shared borders stay shared
simple = shapely.coverage_simplify(shapes, 0.3)
rows = []
for code, g in zip(iso, simple):
    rings = []
    for part in shapely.get_parts(g):
        if part.geom_type != 'Polygon' or (part.area < 0.35 and code not in FINE): continue
        if part.area < 0.08: continue
        pts = [round(v * 10) for xy in part.exterior.coords[:-1] for v in xy]
        if len(pts) >= 6: rings.append(pts)
    if rings: rows.append([code, rings])
rows.sort(key=lambda r: r[0] == 'IN')  # India last, on top
json.dump(rows, open(OUT, 'w'), separators=(',', ':'))
print(len(rows), 'countries', sum(len(r) // 2 for _, rs in rows for r in rs), 'points', os.path.getsize(OUT), 'bytes')
