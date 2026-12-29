import { LOGO } from './logo';

/** The logo on a canvas: its left edge, its baseline and its width, then the colours of the word and its dot */
export function drawLogo(x: CanvasRenderingContext2D, left: number, base: number, width: number, word: string, dot: string) {
  const [from, , wide] = LOGO.box.split(' ').map(Number);
  const s = width / wide;
  x.save();
  x.translate(left - from * s, base);
  x.scale(s, s);
  x.fillStyle = word;
  x.fill(new Path2D(LOGO.word));
  x.fillStyle = dot;
  x.beginPath();
  x.arc(...LOGO.dot, 0, 2 * Math.PI);
  x.fill();
  x.restore();
}
