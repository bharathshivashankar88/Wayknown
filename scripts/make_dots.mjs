// Builds a dotted world map: one dot per grid cell on land, tagged with its country's ISO2 code.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(process.argv[2] + '/');
const { feature } = require('topojson-client');
const { geoContains, geoCentroid, geoBounds } = require('d3-geo');
const topo = JSON.parse(readFileSync(process.argv[2] + '/node_modules/world-atlas/countries-50m.json', 'utf8'));
const num2iso = JSON.parse(readFileSync(process.argv[3], 'utf8'));
const features = feature(topo, topo.objects.countries).features.filter(f => f.id !== '010'); // no Antarctica
const COLS = 100, LAT_TOP = 78, LAT_BOT = -56, STEP = 360 / COLS;
const ROWS = Math.round((LAT_TOP - LAT_BOT) / STEP);
const boxes = features.map(f => geoBounds(f));
const cells = new Map();
for (let r = 0; r < ROWS; r++) {
  const lat = LAT_TOP - (r + 0.5) * STEP;
  for (let c = 0; c < COLS; c++) {
    const lon = -180 + (c + 0.5) * STEP;
    for (let i = 0; i < features.length; i++) {
      const [[x0, y0], [x1, y1]] = boxes[i];
      if (lat < y0 || lat > y1) continue;
      if (x0 <= x1 && (lon < x0 || lon > x1)) continue;
      if (geoContains(features[i], [lon, lat])) { cells.set(`${c},${r}`, num2iso[features[i].id] ?? null); break; }
    }
  }
}
// Make sure small countries still get one dot at their centre
const have = new Set(cells.values());
for (const f of features) {
  const iso = num2iso[f.id];
  if (!iso || have.has(iso)) continue;
  const [lon, lat] = geoCentroid(f);
  const c = Math.min(COLS - 1, Math.max(0, Math.floor((lon + 180) / STEP)));
  const r = Math.min(ROWS - 1, Math.max(0, Math.floor((LAT_TOP - lat) / STEP)));
  cells.set(`${c},${r}`, iso); have.add(iso);
}
const dots = [...cells.entries()].map(([k, iso]) => { const [c, r] = k.split(',').map(Number); return [c, r, iso]; });
writeFileSync(process.argv[4], JSON.stringify({ cols: COLS, rows: ROWS, dots }));
console.log('cols', COLS, 'rows', ROWS, 'dots', dots.length, 'countries', have.size);
