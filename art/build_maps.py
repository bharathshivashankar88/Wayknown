"""The maps for Pinpoint, one for each open country, from Natural Earth's India-view file, so India has its official border:
    python3 art/build_maps.py ne_10m_admin_0_countries_ind.geojson
Flat projection: x = (lon - west) * k * scale, y = (north - lat) * scale. Land around it is drawn without borders."""
import json, math, sys
from shapely.geometry import box, shape
from shapely.ops import unary_union

BOXES = {'JP': (128, 30.1, 146.4, 45.9), 'IN': (67, 6, 98, 37.6), 'IT': (6, 35.4, 19.2, 47.4), 'EG': (24.2, 21.3, 37.4, 32.3), 'BR': (-74.6, -34.5, -33.8, 6), 'MX': (-118.6, 13.9, -86, 33.2)}
BOXES.update({k: tuple(v) for k, v in json.load(open('art/boxes.json')).items()})  # the countries added in December 2026
WIDE = 730
rows = [(f['properties'], shape(f['geometry']).buffer(0)) for f in json.load(open(sys.argv[1]))['features']]
for iso, (w, s, e, n) in BOXES.items():
    k = math.cos(math.radians((n + s) / 2)); scale = WIDE / ((e - w) * k); frame = box(w, s, e, n)
    def path(g, least=0.0):
        g = g.intersection(frame).simplify(1.1 / scale)
        out = ''
        for p in getattr(g, 'geoms', [g]):
            if p.geom_type != 'Polygon' or p.area * scale * scale < least: continue
            for ring in [p.exterior, *p.interiors]:
                out += 'M' + 'L'.join(f'{round((x - w) * k * scale, 1):g} {round((n - y) * scale, 1):g}' for x, y in ring.coords[:-1]) + 'z'
        return out
    own = unary_union([g for p, g in rows if p.get('ISO_A2_EH', p.get('ISO_A2')) == iso or p.get('ISO_A2') == iso])
    rest = unary_union([g for p, g in rows if not (p.get('ISO_A2_EH', p.get('ISO_A2')) == iso or p.get('ISO_A2') == iso) and g.intersects(frame)]).buffer(0.01)
    out = {'west': w, 'north': n, 'k': round(k, 6), 'scale': round(scale, 4), 'w': WIDE, 'h': round((n - s) * scale), 'land': path(own.buffer(0.02).buffer(-0.02), 1.5), 'near': path(rest, 20)}
    open(f'src/games/maps/{iso}.json', 'w').write(json.dumps(out))
    print(iso, out['h'], len(out['land']), len(out['near']))
