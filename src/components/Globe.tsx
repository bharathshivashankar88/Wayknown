import { useEffect, useRef, useState, type CSSProperties } from 'react';

import { ATLAS } from '../lib/atlas';
import { countryArt } from '../lib/countries';
import type { Earth } from '../lib/earth';
import type { Names } from '../lib/names';
import { calm } from '../lib/seen';

/** Where a country's landmark stands, and how wide it is, in radii. Neighbours in Europe are small and a little apart; Switzerland, Portugal, the Netherlands and Singapore have no room for theirs. */
const PAINTED: Record<string, [lon: number, lat: number, wide: number]> = {
  JP: [138, 36.5, 0.26], IN: [79, 22, 0.28], EG: [29, 25.5, 0.2], BR: [-52, -10, 0.32], MX: [-102, 23.5, 0.24], US: [-97, 38, 0.15], AU: [134, -26, 0.34], CN: [103, 34, 0.25], PE: [-74.5, -10, 0.19],
  GB: [-2, 53, 0.13], FR: [1.5, 46, 0.08], ES: [-4.5, 38.5, 0.12], IT: [13.5, 41.5, 0.13], DE: [11.5, 50.5, 0.12], GR: [22.5, 37.5, 0.12], TR: [35.5, 38.5, 0.16], MA: [-7, 30.5, 0.16], AE: [54.5, 22.5, 0.15], JO: [38, 31.5, 0.075],
  TH: [101, 14.5, 0.14], VN: [107, 20.5, 0.13], ID: [111, -7.5, 0.17], KR: [127.5, 36.5, 0.07], MY: [115, 3.5, 0.08], PH: [122.5, 12, 0.08], LK: [80.7, 7.4, 0.06], NZ: [172, -42, 0.13],
  KE: [38, 1.5, 0.12], TZ: [34, -7.5, 0.12], ZA: [24, -30.5, 0.18], IS: [-18.7, 64.8, 0.11], SE: [15, 62, 0.08], FI: [27, 64.5, 0.09], PL: [19.5, 52.5, 0.055], CA: [-108, 57, 0.2], CL: [-71, -27, 0.08], AR: [-66, -41, 0.13], CR: [-84, 10.2, 0.07],
};
/** Every country that can be played */
const PINS: Record<string, [lon: number, lat: number]> = { ...Object.fromEntries(Object.entries(ATLAS).map(([iso, [, , , , , lon, lat]]) => [iso, [lon, lat]])), ...Object.fromEntries(Object.entries(PAINTED).map(([iso, [lon, lat]]) => [iso, [lon, lat]])) };
const OPEN = Object.keys(PINS);
const RADIUS = 0.8; // of half the canvas
const TILT = 0.3; // seen a little from the north
const TURN = (2 * Math.PI) / 75; // once around in 75 seconds
const rad = Math.PI / 180;

const names = new Intl.DisplayNames(['en'], { type: 'region' });
const nameOf = (iso: string) => (iso.length === 2 ? names.of(iso) : undefined);
const ease = (dt: number, speed: number) => 1 - Math.exp(-dt * speed);

/** The countries that can be played, from west to east: the way the globe turns */
export const EASTWARD = [...OPEN].sort((a, b) => PINS[a][0] - PINS[b][0]);

/** The Earth. It turns by itself, follows a finger, and every country on it can be tapped. A red dot stands on each one that can be played. */
export function Globe({ today, done, pick, onPick }: { today: string; done: Set<string>; /** the country in front, chosen here or in the row of stamps */ pick: string | null; onPick: (iso: string | null) => void }) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const words = useRef<HTMLCanvasElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const [flat, setFlat] = useState(false);
  const first = useRef(today);
  const steer = useRef<(iso: string | null) => void>(() => {});
  const choose = useRef(onPick);
  const pickNow = useRef(pick);
  useEffect(() => {
    pickNow.current = pick;
    choose.current = onPick;
  });
  useEffect(() => steer.current(pick), [pick]);

  useEffect(() => {
    const box = stage.current!;
    const node = canvas.current!; // kept: the page may let go of it a frame before this ends
    const pins = OPEN.map((iso) => ({ iso, el: box.querySelector<HTMLElement>(`[data-pin="${iso}"]`)!, lon: PINS[iso][0] * rad, lat: PINS[iso][1] * rad }));
    const still = calm();
    let earth: Earth | null = null;
    let names: Names | null = null;
    const spots = pins.map((p) => ({ iso: p.iso, x: 0, y: 0, z: 0, wide: PAINTED[p.iso]?.[2] ?? 0, tall: 0 }));
    let landmarks: typeof spots = []; // those large enough to be seen; the rest are a dot, and only these take room from the names
    let gone = false;
    let [lon, lat] = [((PINS[first.current] ?? [62])[0] - 14) * rad, TILT]; // today's country starts in front
    let [spin, nod] = [still ? 0 : -TURN, 0]; // radians a second
    let aim: { lon: number; lat: number } | null = null;
    let chosen: string | null = null;
    let hover: string | null = null;
    let over = false;
    let R = 100;
    let [frame, last, seen] = [0, 0, true];
    let [wide, tick] = [0, 0];
    const lit = new Map<string, number>();
    let drag: { x: number; y: number; t: number; far: boolean } | null = null;

    steer.current = (iso) => {
      chosen = iso;
      const p = pins.find((q) => q.iso === iso);
      aim = p ? { lon: p.lon, lat: Math.max(-0.5, Math.min(0.95, p.lat + 0.05)) } : null;
    };

    if (pickNow.current) steer.current(pickNow.current);

    const step = (now: number) => {
      if (gone) return;
      frame = requestAnimationFrame(step);
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      // a page still settling can change the globe's size without telling
      if (++tick % 20 === 0 && node.clientWidth !== wide) fit();
      if (aim) {
        const way = ((((aim.lon - lon + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
        const k = still ? 1 : ease(dt, 3.6);
        lon += way * k;
        lat += (aim.lat - lat) * k;
        spin = nod = 0;
      } else if (!drag?.far) {
        // after a flick it slows down, and slips back into its own pace
        spin += ((still ? 0 : over ? -TURN * 0.25 : -TURN) - spin) * ease(dt, 1.5);
        nod += -nod * ease(dt, 3);
        lon += spin * dt;
        lat += nod * dt + (TILT - lat) * ease(dt, still ? 0 : 0.35);
      }
      lat = Math.max(-1.1, Math.min(1.1, lat));

      for (const iso of new Set([...lit.keys(), hover, chosen])) {
        if (!iso) continue;
        const to = iso === chosen || iso === hover ? 1 : 0;
        const v = (lit.get(iso) ?? 0) + (to - (lit.get(iso) ?? 0)) * ease(dt, 11);
        if (v < 0.01 && !to) lit.delete(iso);
        else lit.set(iso, v);
      }
      const [sl, cl] = [Math.sin(lat), Math.cos(lat)];
      if (earth) earth.draw([Math.cos(lon), -Math.sin(lon) * sl, Math.sin(lon) * cl, 0, cl, sl, -Math.sin(lon), -Math.cos(lon) * sl, Math.cos(lon) * cl], lit);
      else node.style.backgroundPositionX = `${-R - (lon / (2 * Math.PI)) * 4 * R}px`;

      for (const [i, p] of pins.entries()) {
        let x = Math.cos(p.lat) * Math.sin(p.lon - lon);
        const [y1, z1] = [Math.sin(p.lat), Math.cos(p.lat) * Math.cos(p.lon - lon)];
        let [y, z] = [y1 * cl - z1 * sl, y1 * sl + z1 * cl];
        if (!earth) {
          // the plain version is a flat map behind a round window
          x = ((((p.lon - lon + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) - Math.PI) / (Math.PI / 2);
          y = p.lat / (Math.PI / 2);
          z = Math.min(1, (1 - Math.hypot(x, y)) * 2);
        }
        Object.assign(spots[i], { x, y, z });
        if (spots[i].wide && !spots[i].tall) {
          const pic = p.el.querySelector<HTMLImageElement>('.landmark');
          if (pic?.naturalWidth) spots[i].tall = (spots[i].wide * pic.naturalHeight) / pic.naturalWidth;
        }
        const show = Math.max(0, Math.min(1, (z - 0.02) / 0.2));
        const s = p.el.style;
        s.transform = `translate3d(${x * R}px, ${-y * R}px, 0) scale(${0.7 + 0.3 * Math.max(0, z)})`;
        s.opacity = `${show}`;
        s.zIndex = `${p.iso === chosen ? 200 : Math.round(z * 100) + 100}`;
        s.pointerEvents = show < 0.6 ? 'none' : '';
        p.el.classList.toggle('near', p.iso === hover);
      }
      if (earth) names?.draw(lon, lat, R, landmarks, dt, chosen);
    };

    /** The country under a point of the screen. */
    const under = (e: PointerEvent) => {
      const b = node.getBoundingClientRect();
      const r = (b.width / 2) * RADIUS;
      const [x, y] = [(e.clientX - b.left - b.width / 2) / r, -(e.clientY - b.top - b.height / 2) / r];
      const q = 1 - x * x - y * y;
      if (q < 0 || !earth) return null;
      const z = Math.sqrt(q);
      const [up, z1] = [y * Math.cos(lat) + z * Math.sin(lat), z * Math.cos(lat) - y * Math.sin(lat)];
      const iso = earth.at(lon + Math.atan2(x, z1), Math.asin(Math.max(-1, Math.min(1, up))));
      return iso && nameOf(iso) ? iso : null;
    };
    const down = (e: PointerEvent) => {
      if (e.button) return;
      drag = { x: e.clientX, y: e.clientY, t: e.timeStamp, far: false };
    };
    const move = (e: PointerEvent) => {
      if (!drag) {
        if (e.pointerType !== 'mouse') return;
        over = true;
        hover = (e.target as Element).closest('[data-pin]')?.getAttribute('data-pin') ?? under(e);
        box.style.cursor = hover && OPEN.includes(hover) ? 'pointer' : hover || under(e) ? 'default' : 'grab';
        const tag = label.current!;
        const b = box.getBoundingClientRect();
        tag.textContent = hover && !OPEN.includes(hover) ? nameOf(hover)! : '';
        tag.style.transform = `translate(${e.clientX - b.left}px, ${e.clientY - b.top}px) translate(-50%, -150%)`;
        return;
      }
      const [dx, dy] = [e.clientX - drag.x, e.clientY - drag.y];
      if (!drag.far) {
        if (Math.hypot(dx, dy) < 7) return;
        drag.far = true;
        box.setPointerCapture(e.pointerId);
        box.style.cursor = 'grabbing';
        if (label.current) label.current.textContent = '';
        hover = null;
        if (chosen) choose.current(null);
      }
      const dt = Math.max(0.008, (e.timeStamp - drag.t) / 1000);
      lon -= dx / R;
      lat += dy / R;
      spin += (-dx / R / dt - spin) * 0.4;
      nod += (dy / R / dt - nod) * 0.4;
      Object.assign(drag, { x: e.clientX, y: e.clientY, t: e.timeStamp });
    };
    const up = (e: PointerEvent) => {
      const was = drag;
      drag = null;
      if (!was) return;
      if (was.far) {
        if (e.timeStamp - was.t > 120) spin = nod = 0; // held still before letting go
        spin = Math.max(-7, Math.min(7, spin));
        nod = Math.max(-3, Math.min(3, nod));
        box.style.cursor = '';
      } else if (e.type === 'pointerup' && !(e.target as Element).closest('a, button')) choose.current(under(e));
    };
    const leave = () => {
      over = false;
      hover = null;
      if (label.current) label.current.textContent = '';
    };
    // a drag that began on a stamp must not also press it
    let dragged = false;
    const mark = () => {
      dragged = !!drag?.far;
      setTimeout(() => (dragged = false)); // the click, if any, comes right after
    };
    const click = (e: MouseEvent) => {
      if (dragged) {
        e.preventDefault();
        e.stopPropagation();
      }
      dragged = false;
    };
    box.addEventListener('pointerup', mark, true);
    box.addEventListener('click', click, true);
    box.addEventListener('pointerdown', down);
    box.addEventListener('pointermove', move);
    box.addEventListener('pointerup', up);
    box.addEventListener('pointercancel', up);
    box.addEventListener('pointerleave', leave);

    const fit = () => {
      const w = (wide = node.clientWidth);
      R = (w / 2) * (box.classList.contains('flat') ? 1 : RADIUS);
      box.style.setProperty('--r', `${R}px`);
      landmarks = spots.filter((p) => p.wide * R > 20);
      for (const p of pins) p.el.toggleAttribute('data-small', !landmarks.some((l) => l.iso === p.iso));
      earth?.resize(w);
      names?.resize(w);
    };
    const size = new ResizeObserver(fit);
    size.observe(node);
    fit();
    const eye = new IntersectionObserver(([e]) => {
      if (e.isIntersecting === seen && frame) return;
      seen = e.isIntersecting;
      cancelAnimationFrame(frame);
      last = performance.now();
      frame = seen ? requestAnimationFrame(step) : 0;
    });
    eye.observe(box);

    const lost = () => {
      earth = null;
      setFlat(true);
    };
    import('../lib/earth')
      .then(({ createEarth }) => createEarth(node, RADIUS, OPEN, box.clientWidth * Math.min(devicePixelRatio, 2) > 900))
      .then((made) => {
        if (gone) return made.end();
        earth = made;
        node.addEventListener('webglcontextlost', lost);
        fit();
        box.dataset.ready = '';
      })
      .catch(() => !gone && setFlat(true));
    import('../lib/names')
      .then(({ createNames }) => createNames(words.current!, [first.current, ...OPEN]))
      .then((made) => {
        if (gone) return;
        names = made;
        fit();
      })
      .catch(() => {}); // a globe without names still turns
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      size.disconnect();
      eye.disconnect();
      node.removeEventListener('webglcontextlost', lost);
      earth?.end();
    };
  }, []);

  const hrefOf = (iso: string) => (iso === today ? '#/today' : `#/c/${iso}`);
  return (
    <div className="world">
      <div ref={stage} className={`earth ${flat ? 'flat' : ''}`}>
        <canvas ref={canvas} aria-hidden="true" />
        <canvas ref={words} aria-hidden="true" className="earth-words" />
        <ul aria-hidden="true">
          {OPEN.map((iso) => (
            <li key={iso} data-pin={iso} style={iso in PAINTED ? ({ '--w': PAINTED[iso][2] } as CSSProperties) : undefined} className={pick === iso ? 'chosen' : undefined}>
              <button type="button" tabIndex={-1} onClick={() => (pick === iso ? (location.hash = hrefOf(iso)) : onPick(iso))}>
                {iso in PAINTED && <img src={countryArt(iso)!.landmark} alt="" draggable={false} className="landmark" />}
                {iso === today && <span className="pin-today">Today</span>}
                {done.has(iso) && iso !== today && (
                  <svg viewBox="0 0 20 20" aria-hidden="true" className="pin-done">
                    <circle cx="10" cy="10" r="9" />
                    <path d="M5.800 10.300l3 3 5.400-6.200" />
                  </svg>
                )}
              </button>
              <i className="dot" />
            </li>
          ))}
        </ul>
        <span ref={label} aria-hidden="true" className="earth-name" />
        <div aria-live="polite" className="earth-ask">
          {pick && !OPEN.includes(pick) && <p key={pick}>{nameOf(pick)} isn’t open yet. Try another one.</p>}
        </div>
      </div>
    </div>
  );
}
