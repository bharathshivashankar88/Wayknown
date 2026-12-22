/**
 * Each country's journey: its illustration plus the trail drawn over it.
 * Points are in the illustration's own pixel space; the trail runs from the
 * start (Newcomer) to the end (Wayfinder), and each gate marks where a stage is reached.
 */
export type Pt = [number, number];

export type TrailArt = {
  image: string;
  width: number;
  height: number;
  points: Pt[];
  /** Where on the trail each stage is reached: Tourist, Explorer, Insider, Wayfinder. */
  gates: [Pt, Pt, Pt, Pt];
  /** Flag label boxes [x, y, width, height] for Tourist, Explorer, Insider, Wayfinder. */
  flags: [number, number, number, number][];
};

const base = `${import.meta.env.BASE_URL}scenes`;

const TRAILS: Record<string, TrailArt> = {
  JP: {
    image: `${base}/jp/trail.webp`,
    width: 887,
    height: 1175,
    points: [
      [258, 1083], [270, 1010], [300, 960], [380, 905], [450, 862], [482, 810], [468, 778], [420, 760],
      [365, 745], [300, 726], [232, 690], [186, 640], [190, 600], [232, 571], [300, 556], [372, 540],
      [440, 514], [470, 492], [464, 462], [440, 438], [444, 416], [478, 400], [560, 394], [650, 383],
      [708, 357], [700, 322], [640, 300], [560, 290], [502, 278], [492, 254], [532, 234], [592, 224], [632, 213],
    ],
    gates: [[300, 960], [365, 745], [440, 514], [632, 213]],
    flags: [
      [262, 1006, 182, 50],
      [356, 678, 190, 46],
      [237, 418, 170, 48],
      [636, 96, 210, 52],
    ],
  },
};

export const trailFor = (iso: string): TrailArt | null => TRAILS[iso.toUpperCase()] ?? null;

/** A smooth path through the points (Catmull-Rom turned into cubic curves). */
export function smoothPath(pts: Pt[]): string {
  if (pts.length < 2) return '';
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0]} ${p2[1]}`;
  }
  return d;
}
