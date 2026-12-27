// The map for Pinpoint, from Natural Earth's 1:10m shapes (npm world-atlas, topojson-client, topojson-simplify):
//   NODE_PATH=<folder with them> node art/build_pinpoint.mjs
// Flat projection: x = (lon - west) * cos(middle), y = north - lat, both times SCALE.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire(process.env.ATLAS + '/');
const { feature } = require('topojson-client');
const simplify = require('topojson-simplify');
let topo = require('world-atlas/countries-10m.json');
const W = 128, E = 146.4, N = 45.9, S = 30.1, SCALE = 50, K = Math.cos((37.5 * Math.PI) / 180);
topo = simplify.simplify(simplify.presimplify(topo), 0.0012);
const all = feature(topo, topo.objects.countries).features;
const clip = (r) => {
  for (const [i, edge, sign] of [[0, W, 1], [0, E, -1], [1, S, 1], [1, N, -1]]) {
    const out = [];
    r.forEach((b, n) => {
      const a = r[(n + r.length - 1) % r.length];
      const [ia, ib] = [(a[i] - edge) * sign >= 0, (b[i] - edge) * sign >= 0];
      if (ia !== ib) { const t = (edge - a[i]) / (b[i] - a[i]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
      if (ib) out.push(b);
    });
    r = out;
  }
  return r;
};
const path = (f) => {
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  return polys
    .map((p) => clip(p[0]))
    .filter((r) => r.length > 4 && r.some(([x, y]) => x > W && x < E && y > S && y < N))
    .map((r) => 'M' + r.map(([x, y]) => `${Math.round((x - W) * K * SCALE * 10) / 10} ${Math.round((N - y) * SCALE * 10) / 10}`).join('L') + 'z')
    .join('');
};
const size = { w: Math.round((E - W) * K * SCALE), h: Math.round((N - S) * SCALE) };
const out = { west: W, north: N, k: K, scale: SCALE, ...size, land: path(all.find((f) => f.properties.name === 'Japan')), near: all.filter((f) => f.properties.name !== 'Japan').map(path).join('') };
writeFileSync('src/expedition/japan.json', JSON.stringify(out));
console.log(size, out.land.length, out.near.length);
