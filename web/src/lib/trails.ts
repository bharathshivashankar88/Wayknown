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
    image: `${base}/jp/journey.webp`,
    width: 1024,
    height: 1536,
    // traced along the painted path, from the city to the mountain bridge
    points: [
      [348, 1367], [393, 1331], [444, 1305], [459, 1259], [420, 1218], [426, 1162], [401, 1114], [346, 1099],
      [290, 1087], [233, 1077], [181, 1056], [204, 1019], [260, 1004], [310, 977], [363, 955], [416, 932],
      [471, 915], [517, 880], [553, 836], [583, 788], [633, 760], [678, 727], [657, 681], [603, 661],
      [568, 624], [612, 591], [668, 579], [702, 537], [665, 497], [648, 452], [684, 408], [645, 370],
      [590, 356], [542, 328], [577, 294], [627, 268],
    ],
    gates: [[420, 1218], [416, 932], [668, 579], [627, 268]],
    flags: [
      [474, 1160, 214, 66],
      [474, 846, 246, 66],
      [724, 506, 222, 66],
      [668, 292, 278, 66],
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
