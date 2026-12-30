type Row = [iso: string, name: string, lon: number, lat: number, wide: number];
type Name = { row: Row; pic: HTMLCanvasElement; w: number; h: number; show: number; /** which side of its landmark it stands on */ side: number };
type Spot = { iso: string; x: number; y: number; z: number; /** its landmark, in radii */ wide: number; tall: number };

const rad = Math.PI / 180;
/** Countries whose name is always wider than they are, but which lie in open water: it may stand there. */
const ISLANDS = 'AG BB BH BS CU CV CY DM FJ GD HT IS JM KI KM KN LC LK MG MH MT MU MV NR NZ PH PW SB SC SG ST TL TO TT TV VC VU WS'.split(' ');
const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** Every name on the globe, written over it so it is sharp on any screen. Countries that can be played are large and bold and take their room first; the others are small and quiet, and show only where they fit inside their borders. */
export async function createNames(canvas: HTMLCanvasElement, /** the countries that can be played, today's first */ open: string[]) {
  const base = `${import.meta.env.BASE_URL}art/earth`;
  const [all] = await Promise.all([fetch(`${base}/names.json`).then((r) => r.json() as Promise<Row[]>), document.fonts.load("800 12px 'Source Serif 4 Variable'")]);
  const rows = all.filter((r, i) => !r[0] || all.findIndex((q) => q[0] === r[0]) === i); // once each: some have far-off islands of their own
  const pen = canvas.getContext('2d')!;
  const played = new Set(open);
  let names: Name[] = [];
  let [size, dots, half] = [12, 1, 0];

  /** Each name is drawn once, with paper around its letters, and then only moved. */
  const write = () => {
    names = rows.map((row) => {
      const big = played.has(row[0]);
      const px = size * (big ? 1.2 : row[0] ? 0.86 : 0.95);
      const edge = big ? 4.5 : 3;
      const pic = document.createElement('canvas');
      const p = pic.getContext('2d')!;
      const font = `${big ? 800 : 600} ${px * dots}px 'Source Serif 4 Variable', Georgia, serif`;
      p.font = font;
      const w = p.measureText(row[1]).width + 2 * edge * dots;
      const h = px * 1.55 * dots;
      [pic.width, pic.height] = [Math.ceil(w), Math.ceil(h)];
      const water = !big && (!row[0] || ISLANDS.includes(row[0]));
      Object.assign(p, { font, textBaseline: 'middle', lineJoin: 'round', lineWidth: edge * dots, strokeStyle: big ? '#fffaec' : water ? 'rgb(11 48 64 / .5)' : 'rgb(255 250 236 / .5)', fillStyle: water ? '#fdf6e4' : big ? '#102b40' : '#5b6a72' });
      p.strokeText(row[1], edge * dots, h / 2);
      p.fillText(row[1], edge * dots, h / 2);
      return { row, pic, w: w / dots, h: h / dots, show: 0, side: 0 };
    });
    names.sort((a, b) => Number(b.row[0] === open[0]) - Number(a.row[0] === open[0]) || Number(played.has(b.row[0])) - Number(played.has(a.row[0])));
  };
  return {
    resize(css: number) {
      const to = css > 520 ? 13 : css > 380 ? 11.5 : 10;
      const at = Math.min(devicePixelRatio || 1, 2);
      canvas.width = canvas.height = Math.round(css * at);
      half = css / 2;
      if (to !== size || at !== dots || !names.length) {
        [size, dots] = [to, at];
        write();
      }
    },
    /** `R`: the ball's radius on screen. `pins`: the landmarks, which nothing is written over. */
    draw(lon: number, lat: number, R: number, pins: Spot[], dt: number, chosen: string | null) {
      const [sl, cl] = [Math.sin(lat), Math.cos(lat)];
      const ease = 1 - Math.exp(-dt * 9);
      pen.setTransform(dots, 0, 0, dots, 0, 0);
      pen.clearRect(0, 0, half * 2, half * 2);
      type Box = [number, number, number, number];
      const taken: Box[] = [];
      const free = (b: Box) => !taken.some((t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]);
      for (const p of pins) {
        const mark = (R * p.wide) / 2;
        if (p.z > 0.1) taken.push([p.x * R - mark, -p.y * R - R * p.tall * 0.9, p.x * R + mark, -p.y * R + R * 0.02]);
      }
      // the chosen country is always named, before any other takes its room
      const mine = names.find((n) => chosen && n.row[0] === chosen);
      for (const n of mine ? [mine, ...names.filter((q) => q !== mine)] : names) {
        const [iso, , l, a, wide] = n.row;
        const [sx, y1, z1] = [Math.cos(a * rad) * Math.sin(l * rad - lon), Math.sin(a * rad), Math.cos(a * rad) * Math.cos(l * rad - lon)];
        const [sy, z] = [y1 * cl - z1 * sl, y1 * sl + z1 * cl];
        const pin = pins.find((p) => p.iso === iso);
        const gap = n.show > 0.5 ? 0 : 4; // a name on show keeps its place until something really needs it
        const near = z > (n.show > 0.5 ? 0.34 : 0.4);
        const fits = !iso || played.has(iso) || (!ISLANDS.includes(iso) && wide * rad * R * z > n.w * (n.show > 0.5 ? 0.36 : 0.42));
        // at the foot of its landmark; else to its right or left. Without a landmark: under its dot, or beside it
        const mark = pin ? (R * pin.wide) / 2 : 0;
        const [px, py] = pin ? [pin.x * R, -pin.y * R] : [sx * R, -sy * R];
        const sides = !played.has(iso) ? [[0, 0]] : pin ? [[0, Math.max(R * 0.05, 11) + n.h / 2], [mark + 5 + n.w / 2, -R * pin.tall * 0.3], [-mark - 5 - n.w / 2, -R * pin.tall * 0.3]] : [[0, 9 + n.h / 2], [10 + n.w / 2, 0], [-10 - n.w / 2, 0]];
        const boxAt = ([dx, dy]: number[], room = gap): Box => [px + dx - n.w / 2 - room, py + dy - n.h / 2 + 3 - room, px + dx + n.w / 2 + room, py + dy + n.h / 2 - 3 + room];
        const fine = (b: Box) => free(b) && Math.hypot(Math.max(-b[0], b[2]), (b[1] + b[3]) / 2) < R * 1.06; // and none hangs off the globe
        let on = near && fits && fine(boxAt(sides[n.side]));
        if (n.side && free(boxAt(sides[0], 9))) on = false; // back to its foot, by way of fading out
        if (!on && near && fits && n.show < 0.05) {
          const side = sides.findIndex((s) => fine(boxAt(s)));
          if (side >= 0) [n.side, on] = [side, true];
        }
        if (n === mine && near) on = true;
        const box = boxAt(sides[n.side]);
        const [x, y] = [px + sides[n.side][0], py + sides[n.side][1]];
        if (on) taken.push(box);
        n.show += ((on ? 1 : 0) - n.show) * ease;
        if (n.show < 0.02) continue;
        pen.globalAlpha = (!iso || played.has(iso) ? 1 : 0.75) * n.show * clamp((z - 0.24) / 0.25);
        pen.drawImage(n.pic, half + x - n.w / 2, half + y - n.h / 2, n.w, n.h);
      }
      pen.globalAlpha = 1;
    },
  };
}
export type Names = Awaited<ReturnType<typeof createNames>>;
