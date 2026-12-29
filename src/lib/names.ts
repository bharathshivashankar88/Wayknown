type Row = [iso: string, name: string, lon: number, lat: number, wide: number];
type Name = { row: Row; pic: HTMLCanvasElement; w: number; h: number; /** its place on the sheet of flags */ cell: number; show: number; flag: number };
type Spot = { iso: string; x: number; y: number; z: number; /** its landmark, in radii */ wide: number };

const rad = Math.PI / 180;
const HIGH = 0.11; // how far the flags float above the ground, in radii
/** Countries whose name is always wider than they are, but which lie in open water: it may stand there. */
const ISLANDS = 'AG BB BH BS CU CV CY DM FJ GD HT IS JM KI KM KN LC LK MG MH MT MU MV NR NZ PH PW SB SC SG ST TL TO TT TV VC VU WS'.split(' ');
const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** Flags grow faint towards the rim, and just show from behind it. After FlagGlobe by @dhxwhy (21st.dev). */
const flagged = (depth: number, rim: number) => {
  if (depth >= 0) {
    const t = clamp(depth / 0.35);
    return 0.4 + 0.6 * t * t * (3 - 2 * t);
  }
  return 0.4 * Math.max(clamp(rim / 0.03), clamp(1 + depth * 6)) * clamp(1 + depth * 2.5);
};

/** Every name and flag on the globe. Names are all in one letter and one size, written over the globe, so they are sharp on any screen. The largest countries come first; a smaller one's name shows as soon as it has room. */
export async function createNames(canvas: HTMLCanvasElement, /** the countries that can be played: always named, the others paler */ open: string[]) {
  const base = `${import.meta.env.BASE_URL}art/earth`;
  const flags = new Image();
  flags.src = `${base}/flags.webp`;
  const [rows] = await Promise.all([fetch(`${base}/names.json`).then((r) => r.json() as Promise<Row[]>), flags.decode(), document.fonts.load("700 12px 'Source Serif 4 Variable'")]);
  const seas = rows.filter((r) => !r[0]).length;
  const pen = canvas.getContext('2d')!;
  const played = new Set(open);
  let names: Name[] = [];
  let [size, dots, half] = [12, 1, 0];

  /** Each name is drawn once, with paper around its letters, and then only moved. */
  const write = () => {
    names = rows.map((row, i) => {
      const pic = document.createElement('canvas');
      const p = pic.getContext('2d')!;
      const font = `700 ${size * dots}px 'Source Serif 4 Variable', Georgia, serif`;
      p.font = font;
      const w = p.measureText(row[1]).width + 6 * dots;
      const h = size * 1.5 * dots;
      [pic.width, pic.height] = [Math.ceil(w), Math.ceil(h)];
      const water = !row[0] || ISLANDS.includes(row[0]);
      Object.assign(p, { font, textBaseline: 'middle', lineJoin: 'round', lineWidth: 3 * dots, strokeStyle: water ? 'rgb(11 48 64 / .6)' : 'rgb(255 250 236 / .72)', fillStyle: water ? '#fdf6e4' : '#102b40' });
      p.strokeText(row[1], 3 * dots, h / 2);
      p.fillText(row[1], 3 * dots, h / 2);
      return { row, pic, w: w / dots, h: h / dots, cell: i - seas, show: 0, flag: 0 };
    });
    names.sort((a, b) => Number(open.includes(b.row[0])) - Number(open.includes(a.row[0])));
  };
  return {
    resize(css: number) {
      const to = css > 520 ? 13 : 11.5;
      const at = Math.min(devicePixelRatio || 1, 2);
      canvas.width = canvas.height = Math.round(css * at);
      half = css / 2;
      if (to !== size || at !== dots || !names.length) {
        [size, dots] = [to, at];
        write();
      }
    },
    /** `R`: the ball's radius on screen. `pins`: the landmarks, which nothing is written over. */
    draw(lon: number, lat: number, R: number, pins: Spot[], dt: number) {
      const [sl, cl] = [Math.sin(lat), Math.cos(lat)];
      const ease = 1 - Math.exp(-dt * 9);
      pen.setTransform(dots, 0, 0, dots, 0, 0);
      pen.clearRect(0, 0, half * 2, half * 2);
      type Box = [number, number, number, number];
      const taken: Box[] = [];
      const free = (b: Box) => !taken.some((t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]);
      for (const p of pins) {
        const mark = (R * p.wide) / 2;
        if (p.z > 0.1) taken.push([p.x * R - mark, -p.y * R - mark * 1.5, p.x * R + mark, -p.y * R + R * 0.02]);
      }
      const fw = Math.max(13, R * 0.075);
      const fh = (fw * 2) / 3;
      for (const n of names) {
        const [iso, , l, a, wide] = n.row;
        const [sx, y1, z1] = [Math.cos(a * rad) * Math.sin(l * rad - lon), Math.sin(a * rad), Math.cos(a * rad) * Math.cos(l * rad - lon)];
        const [sy, z] = [y1 * cl - z1 * sl, y1 * sl + z1 * cl];
        const pin = pins.find((p) => p.iso === iso);
        let [x, y] = [sx * R, -sy * R];
        if (pin) y = -pin.y * R + R * 0.045 + n.h / 2; // named at the foot of its landmark

        const fits = !iso || pin || ISLANDS.includes(iso) || wide * rad * R * z > n.w * (n.show > 0.5 ? 0.36 : 0.42);
        const gap = n.show > 0.5 ? 0 : 4; // a name on show keeps its place until something really needs it
        const left = pin ? (fw + 3) / 2 : 0;
        const waves = !!iso && iso !== 'GL'; // no flag of its own on the sheet
        const over = pin || !waves ? 0 : fh - 1; // name and flag stand together
        const box: Box = [x - n.w / 2 - left - gap, y - n.h / 2 + 2 - over - gap, x + n.w / 2 + left + gap, y + n.h / 2 - 2 + gap];
        const on = z > (n.show > 0.5 ? 0.34 : 0.4) && !!fits && free(box);
        if (on) taken.push(box);
        n.show += ((on ? 1 : 0) - n.show) * ease;
        if (n.show > 0.02) {
          pen.globalAlpha = (!iso || played.has(iso) ? 1 : 0.6) * n.show * clamp((z - 0.24) / 0.25);
          pen.drawImage(n.pic, half + x - n.w / 2 + left, half + y - n.h / 2, n.w, n.h);
        }
        if (!waves) continue;

        // the flag stands on its country's name; without room for a name it floats by itself
        const up = 1 + HIGH;
        const [fx, fy] = pin ? [x - n.w / 2, y] : [x * (up - HIGH * n.show), (y * up - fh * 0.5) * (1 - n.show) + (y - n.h * 0.36 - fh / 2) * n.show];
        const tight: Box = [fx - fw * 0.36, fy - fh * 0.36, fx + fw * 0.36, fy + fh * 0.36];
        const flies = z > -0.42 && (pin || on ? on : free(tight));
        if (flies && !pin && !on) taken.push(tight);
        n.flag += ((flies ? 1 : 0) - n.flag) * ease;
        const alpha = (played.has(iso) ? 1 : 0.4) * n.flag * (pin ? clamp((z - 0.24) / 0.25) : flagged(z, Math.hypot(fx, fy) / R - 1));
        if (alpha < 0.02) continue;
        pen.globalAlpha = alpha;
        pen.fillStyle = 'rgb(8 30 44 / .45)';
        pen.fillRect(half + fx - fw / 2 - 0.7, half + fy - fh / 2 - 0.4, fw + 1.4, fh + 1.8);
        pen.drawImage(flags, (n.cell % 20) * 48, Math.floor(n.cell / 20) * 32, 48, 32, half + fx - fw / 2, half + fy - fh / 2, fw, fh);
      }
      pen.globalAlpha = 1;
    },
  };
}
export type Names = Awaited<ReturnType<typeof createNames>>;
