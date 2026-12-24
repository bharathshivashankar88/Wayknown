import { useEffect, useRef } from 'react';

import { flagOf } from '../lib/countries';

/** The countries that can be played, and where their flag stands. */
const PINS: Record<string, [lon: number, lat: number]> = { JP: [138, 37], IN: [79, 22], IT: [12.5, 42.5], EG: [30, 27], BR: [-52, -10], MX: [-102, 23.5] };
const TILT = 0.32; // seen a little from the north
const TURN = 48_000; // one turn, in milliseconds

type Land = { iso: string; rings: Float32Array[] };
const unit = (lon: number, lat: number) => {
  const [l, p] = [(lon * Math.PI) / 180, (lat * Math.PI) / 180];
  return [Math.cos(p) * Math.sin(l), Math.sin(p), Math.cos(p) * Math.cos(l)];
};

/** A turning globe drawn from the map itself, with a flag on every country that is open. Only decoration. */
export function Globe() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current!;
    const x = el.getContext('2d')!;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let land: Land[] = [];
    let frame = 0;
    let last = 0;
    let seen = true;
    let size = 0;
    const flags = Object.keys(PINS).map((iso) => {
      const img = new Image();
      img.src = flagOf(iso);
      return { iso, img, at: unit(...PINS[iso]) };
    });

    const draw = (now: number) => {
      const R = size / 2 - size * 0.055;
      const c = size / 2;
      // starts over the Indian Ocean, with Italy, Egypt, India and Japan in view
      const spin = ((calm ? 0 : -now / TURN) + 0.19) * Math.PI * 2;
      const [cs, sn, ct, st] = [Math.cos(spin), Math.sin(spin), Math.cos(TILT), Math.sin(TILT)];
      const turn = (ux: number, uy: number, uz: number): [number, number, number] => {
        const a = ux * cs - uz * sn;
        const b = ux * sn + uz * cs;
        return [a, uy * ct - b * st, uy * st + b * ct];
      };
      x.clearRect(0, 0, size, size);

      const sea = x.createRadialGradient(c - R * 0.35, c - R * 0.4, R * 0.1, c, c, R);
      sea.addColorStop(0, '#2f9db0');
      sea.addColorStop(0.62, '#166a86');
      sea.addColorStop(1, '#0c3f5f');
      x.fillStyle = sea;
      x.beginPath();
      x.arc(c, c, R, 0, Math.PI * 2);
      x.fill();
      x.save();
      x.clip();

      // lines of latitude and longitude
      x.strokeStyle = 'rgba(255,253,250,.13)';
      x.lineWidth = size / 640;
      x.beginPath();
      const line = (pts: number[][]) => {
        let pen = false;
        for (const p of pts) {
          const [a, b, z] = turn(p[0], p[1], p[2]);
          if (z < 0) pen = false;
          else if (pen) x.lineTo(c + a * R, c - b * R);
          else {
            x.moveTo(c + a * R, c - b * R);
            pen = true;
          }
        }
      };
      for (let lon = -180; lon < 180; lon += 30) line(Array.from({ length: 33 }, (_, i) => unit(lon, -80 + i * 5)));
      for (let lat = -60; lat <= 60; lat += 30) line(Array.from({ length: 73 }, (_, i) => unit(-180 + i * 5, lat)));
      x.stroke();

      for (const { iso, rings } of land) {
        x.beginPath();
        for (const r of rings) {
          let front = false;
          for (let i = 2; i < r.length && !front; i += 9) front = turn(r[i - 2], r[i - 1], r[i])[2] > 0;
          if (!front) continue;
          for (let i = 0; i < r.length; i += 3) {
            let [a, b] = [0, 0];
            const t = turn(r[i], r[i + 1], r[i + 2]);
            [a, b] = t;
            if (t[2] < 0) {
              // behind the edge: slide to the edge, so the shape stays closed
              const d = Math.hypot(a, b) || 1;
              a /= d;
              b /= d;
            }
            if (i) x.lineTo(c + a * R, c - b * R);
            else x.moveTo(c + a * R, c - b * R);
          }
          x.closePath();
        }
        x.fillStyle = PINS[iso] ? '#f2b84b' : '#f3e3bf';
        x.fill('evenodd');
        x.strokeStyle = 'rgba(90,61,30,.45)';
        x.lineWidth = size / 900;
        x.stroke();
      }

      // light from the upper left, dark at the far edge
      const shade = x.createRadialGradient(c - R * 0.38, c - R * 0.45, R * 0.3, c, c, R * 1.04);
      shade.addColorStop(0, 'rgba(255,255,255,.2)');
      shade.addColorStop(0.45, 'rgba(255,255,255,0)');
      shade.addColorStop(1, 'rgba(4,20,40,.62)');
      x.fillStyle = shade;
      x.fillRect(0, 0, size, size);
      x.restore();
      x.strokeStyle = 'rgba(190,232,236,.5)';
      x.lineWidth = size / 260;
      x.beginPath();
      x.arc(c, c, R, 0, Math.PI * 2);
      x.stroke();

      // the flags, on little poles; those further back first
      const w = size * 0.098;
      for (const f of flags.map((g) => ({ ...g, p: turn(g.at[0], g.at[1], g.at[2]) })).sort((a, b) => a.p[2] - b.p[2])) {
        const [a, b, z] = f.p;
        if (z < 0.06 || !f.img.complete || !f.img.naturalWidth) continue;
        const k = 0.72 + 0.28 * z;
        const [px, py] = [c + a * R, c - b * R];
        x.globalAlpha = Math.min(1, (z - 0.06) * 7);
        const [fw, fh, pole] = [w * k, (w * k * 2) / 3, w * k * 1.12];
        x.strokeStyle = '#fffdfa';
        x.lineWidth = size / 210;
        x.lineCap = 'round';
        x.beginPath();
        x.moveTo(px, py);
        x.lineTo(px, py - pole);
        x.stroke();
        x.fillStyle = '#fffdfa';
        x.fillRect(px - size / 420, py - pole - size / 300, fw + size / 150, fh + size / 150);
        x.drawImage(f.img, px + size / 420, py - pole, fw, fh);
        x.fillStyle = '#d4230d';
        x.beginPath();
        x.arc(px, py, size / 120, 0, Math.PI * 2);
        x.fill();
        x.globalAlpha = 1;
      }
    };

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      // thirty pictures a second are enough for a slow turn, and kinder to phones
      if (!seen || now - last < 32) return;
      last = now;
      draw(now);
    };
    const fit = () => {
      size = Math.round(el.clientWidth * Math.min(devicePixelRatio, 2));
      if (!size) return;
      el.width = el.height = size;
      draw(calm ? 0 : last);
    };
    const resize = new ResizeObserver(fit);
    resize.observe(el);
    const view = new IntersectionObserver(([e]) => (seen = e.isIntersecting));
    view.observe(el);
    let gone = false;
    fetch(`${import.meta.env.BASE_URL}art/globe.json`)
      .then((r) => r.json())
      .then((all: [string, number[][]][]) => {
        if (gone) return;
        land = all.map(([iso, rings]) => ({
          iso,
          rings: rings.map((r) => {
            const out = new Float32Array((r.length / 2) * 3);
            for (let i = 0; i < r.length / 2; i++) out.set(unit(r[i * 2] / 10, r[i * 2 + 1] / 10), i * 3);
            return out;
          }),
        }));
        if (calm) draw(0);
      })
      .catch(() => {});
    for (const f of flags) f.img.onload = () => calm && draw(0);
    if (!calm) frame = requestAnimationFrame(tick);
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      resize.disconnect();
      view.disconnect();
    };
  }, []);
  return <canvas ref={canvas} aria-hidden="true" className="globe" />;
}
