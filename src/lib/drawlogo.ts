import { LOGO } from './logo';

/** The logo on a canvas: its left edge, its baseline and its width, then the colours of known and of way with the dot */
export function drawLogo(x: CanvasRenderingContext2D, left: number, base: number, width: number, known: string, way: string) {
  const [from, , wide] = LOGO.box.split(' ').map(Number);
  const s = width / wide;
  x.save();
  x.translate(left - from * s, base - LOGO.base * s);
  x.scale(s, s);
  x.fillStyle = known;
  x.fill(new Path2D(LOGO.known));
  x.fillStyle = way;
  x.fill(new Path2D(LOGO.way));
  x.beginPath();
  x.arc(...LOGO.dot, 0, 2 * Math.PI);
  x.fill();
  x.restore();
}
