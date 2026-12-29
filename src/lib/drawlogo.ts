import { LOGO } from './logo';

/** The logo on a canvas: its left edge, its baseline and its width, then the colours of way and of known with the dot */
export function drawLogo(x: CanvasRenderingContext2D, left: number, base: number, width: number, way: string, known: string) {
  const [from, , wide] = LOGO.box.split(' ').map(Number);
  const s = width / wide;
  x.save();
  x.translate(left - from * s, base);
  x.scale(s, s);
  x.fillStyle = way;
  x.fill(new Path2D(LOGO.way));
  x.fillStyle = known;
  x.fill(new Path2D(LOGO.known));
  x.beginPath();
  x.arc(...LOGO.dot, 0, 2 * Math.PI);
  x.fill();
  x.restore();
}
