import { BRAND, LINK_TEXT, TAGLINE } from './brand';
import { emblemOf } from '../components/ui';
import type { DayResult } from './api';
import { CLOTH, type CountryArt } from './countries';
import { COLUMNS, ROWS, squaresOf } from './grid';
import { describe } from './result';

export const W = 1080;
export const H = 1350; // Instagram's 4:5 portrait

export const load = (src: string) =>
  new Promise<HTMLImageElement>((ok, fail) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = fail;
    i.src = src;
  });

export const serif = "'Source Serif 4 Variable', Georgia, serif";
export const sans = "'Figtree Variable', system-ui, sans-serif";
export const fonts = () => Promise.all([`700 40px ${serif}`, `italic 600 40px ${serif}`, `700 40px ${sans}`].map((f) => document.fonts.load(f)));

/** An empty picture and the few tools to draw on it. */
export function blank() {
  const css = getComputedStyle(document.documentElement);
  const c = (name: string) => css.getPropertyValue(`--color-${name}`).trim();
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const x = canvas.getContext('2d')!;
  const text = (t: string, px: number, py: number, font: string, colour: string) => {
    x.font = font;
    x.fillStyle = colour;
    x.fillText(t, px, py);
  };
  const done = () => new Promise<Blob>((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error('no picture'))), 'image/png'));
  return { x, c, text, done };
}

/** The map as in the game: squares in colour where a question was answered. */
function drawGrid(x: CanvasRenderingContext2D, colour: HTMLImageElement, faded: HTMLImageElement, explored: number[], left: number, top: number, w: number, h: number, between: number) {
  const open = new Set(explored.flatMap(squaresOf));
  const tw = (w - between * (COLUMNS - 1)) / COLUMNS;
  const th = (h - between * (ROWS - 1)) / ROWS;
  for (let i = 0; i < COLUMNS * ROWS; i++) {
    const [col, row] = [i % COLUMNS, Math.floor(i / COLUMNS)];
    const img = open.has(i) ? colour : faded;
    const [iw, ih] = [img.width / COLUMNS, img.height / ROWS];
    x.drawImage(img, col * iw, row * ih, iw, ih, left + col * (tw + between), top + row * (th + between), tw, th);
  }
}

/** A round postmark: words around the edge, a big and a small line in the middle. */
function postmark(x: CanvasRenderingContext2D, ink: string, R: number, paper: number, words: { over: string; under: string; big: string; small: string }) {
  const k = R / 176;
  x.globalAlpha = paper;
  x.fillStyle = '#fffdfa';
  x.beginPath();
  x.arc(0, 0, R + 10 * k, 0, Math.PI * 2);
  x.fill();
  x.globalAlpha = 1;
  x.strokeStyle = ink;
  for (const [radius, line] of [
    [R, 7 * k],
    [R - 50 * k, 3.5 * k],
  ]) {
    x.lineWidth = line;
    x.beginPath();
    x.arc(0, 0, radius, 0, Math.PI * 2);
    x.stroke();
  }
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillStyle = ink;
  const at = R - 25 * k;
  const around = (text: string, outward: 1 | -1) => {
    x.font = `700 ${30 * k}px ${sans}`;
    const step = (ch: string) => ((x.measureText(ch).width + 2.5 * k) / at) * outward;
    let turn = -[...text].reduce((sum, ch) => sum + step(ch), 0) / 2;
    for (const ch of text) {
      turn += step(ch) / 2;
      x.save();
      x.rotate(turn);
      x.translate(0, -at * outward);
      x.fillText(ch, 0, 2);
      x.restore();
      turn += step(ch) / 2;
    }
  };
  around(words.over, 1);
  around(words.under, -1);
  let px = 74 * k;
  do x.font = `700 ${(px -= 1)}px ${serif}`;
  while (x.measureText(words.big).width > 224 * k);
  x.fillText(words.big, 0, -13 * k);
  x.font = `700 ${27 * k}px ${sans}`;
  x.fillText(words.small, 0, 38 * k);
}

const longDay = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

/** The postcard home: the map as far as it was coloured in, the rarest stamp, every stamp earned, and who sent it. */
export async function drawPostcard(art: CountryArt, day: { explored: number[]; counts: number[]; points: number }, r: DayResult): Promise<Blob> {
  const best = day.counts.reduce((top, n, i) => (n ? i + 1 : top), 0);
  const [colour, faded, stamp, emblem, scenes] = await Promise.all([
    load(art.colour),
    load(art.faded),
    load(best ? art.stamps[best - 1].src : art.none),
    load(emblemOf(r.crest)),
    Promise.all(art.stamps.map((s) => load(s.scene))),
    fonts(),
  ]);
  const { x, c, text, done } = blank();
  const shadow = (blur: number) => {
    x.shadowColor = blur ? 'rgba(70,45,10,.36)' : 'transparent';
    x.shadowBlur = blur;
    x.shadowOffsetY = blur / 2.4;
  };

  // card stock with notched double rules
  x.fillStyle = c('page');
  x.fillRect(0, 0, W, H);
  const rule = (inset: number, notch: number, width: number, colour_: string) => {
    const [l, t, R, b] = [inset, inset, W - inset, H - inset];
    x.beginPath();
    x.moveTo(l + notch, t);
    x.lineTo(R - notch, t);
    x.arc(R, t, notch, Math.PI, Math.PI / 2, true);
    x.lineTo(R, b - notch);
    x.arc(R, b, notch, -Math.PI / 2, Math.PI, true);
    x.lineTo(l + notch, b);
    x.arc(l, b, notch, 0, -Math.PI / 2, true);
    x.lineTo(l, t + notch);
    x.arc(l, t, notch, Math.PI / 2, 0, true);
    x.lineWidth = width;
    x.strokeStyle = colour_;
    x.stroke();
  };
  rule(28, 44, 5, c('red'));
  rule(42, 46, 2, c('red'));

  // greetings
  text('Greetings from', 92, 134, `italic 600 50px ${serif}`, c('red'));
  let size = 132;
  do x.font = `700 ${(size -= 4)}px ${serif}`;
  while (x.measureText(art.name).width > 600);
  text(art.name, 86, 250, `700 ${size}px ${serif}`, c('navy'));
  x.font = `700 56px ${serif}`;
  const lw = x.measureText(BRAND).width;
  text(BRAND, 972 - lw, 134, `700 56px ${serif}`, c('navy'));
  text('.', 972, 134, `700 56px ${serif}`, c('red'));

  // the map, a print on white paper
  const mw = 560;
  const mh = (mw * art.height) / art.width;
  const my = 312 + (657 - mh) / 2;
  x.save();
  x.translate(92 + mw / 2, my + mh / 2);
  x.rotate(-0.018);
  shadow(26);
  x.fillStyle = '#fffdf8';
  x.fillRect(-mw / 2 - 18, -mh / 2 - 18, mw + 36, mh + 36);
  shadow(0);
  drawGrid(x, colour, faded, day.explored, -mw / 2, -mh / 2, mw, mh, 6);
  x.restore();

  // the rarest stamp, cancelled
  const sh = 640;
  const sw = (sh * stamp.width) / stamp.height;
  x.save();
  x.translate(836, 560);
  x.rotate(0.05);
  shadow(30);
  if (!best) x.globalAlpha = 0.5;
  x.drawImage(stamp, -sw / 2, -sh / 2, sw, sh);
  x.restore();
  x.save();
  x.strokeStyle = c('navy');
  x.lineWidth = 5;
  x.globalAlpha = 0.8;
  for (let n = 0; n < 5; n++) {
    x.beginPath();
    for (let px = 0; px <= 226; px += 5) x.lineTo(800 + px, 898 + n * 20 + Math.sin(px / 20) * 7);
    x.stroke();
  }
  x.restore();
  x.save();
  x.translate(696, 936);
  x.rotate(-0.2);
  postmark(x, c('navy'), 104, 0.9, { over: art.name, under: longDay(r.date), big: `${day.points}`, small: 'points' });
  x.restore();

  // every stamp of the day
  const s = 118;
  scenes.forEach((img, n) => {
    const px = 92 + n * (s + 18);
    const py = 1046;
    if (day.counts[n]) {
      shadow(10);
      x.fillStyle = c('stamp');
      x.fillRect(px, py, s, s);
      shadow(0);
      x.drawImage(img, px + 8, py + 8, s - 16, s - 16);
    } else {
      x.strokeStyle = c('teal');
      x.globalAlpha = 0.5;
      x.lineWidth = 2.5;
      x.setLineDash([9, 7]);
      x.strokeRect(px + 2, py + 2, s - 4, s - 4);
      x.setLineDash([]);
      x.globalAlpha = 1;
    }
    if (day.counts[n] > 1) {
      x.beginPath();
      x.arc(px + s - 4, py + 4, 23, 0, Math.PI * 2);
      x.fillStyle = c('red');
      x.fill();
      x.textAlign = 'center';
      text(`×${day.counts[n]}`, px + s - 4, py + 13, `700 26px ${sans}`, c('page'));
      x.textAlign = 'left';
    }
  });
  x.textAlign = 'right';
  text(`${day.explored.length} of ${ROWS}`, 984, 1108, `700 58px ${serif}`, c('navy'));
  text('answers found', 984, 1150, `600 29px ${sans}`, c('navy-soft'));

  // from whom, and where to play
  x.drawImage(emblem, 88, 1188, 96, 96);
  x.textAlign = 'left';
  let name = 50;
  do x.font = `700 ${(name -= 2)}px ${serif}`;
  while (x.measureText(r.name).width > 440);
  text(r.name, 204, 1232, `700 ${name}px ${serif}`, c('navy'));
  text(TAGLINE, 204, 1272, `italic 600 31px ${serif}`, c('red'));
  x.textAlign = 'right';
  let link = 29;
  do x.font = `600 ${(link -= 1)}px ${sans}`;
  while (x.measureText(LINK_TEXT).width > 400);
  text(LINK_TEXT, 984, 1272, `600 ${link}px ${sans}`, c('navy'));
  return done();
}

/**
 * The picture players share: the rarest stamp of the day over the country's flag, cancelled with a postmark for their rank.
 * The map is a small print in the corner, when we know which squares are open.
 */
export async function drawStamp(art: CountryArt, r: DayResult, explored?: number[]): Promise<Blob> {
  const [img, flag, cloth, colour, faded] = await Promise.all([
    load(r.stamp ? art.stamps[r.stamp - 1].src : art.none),
    load(art.flag),
    load(CLOTH),
    explored && load(art.colour),
    explored && load(art.faded),
    fonts(),
  ]);
  const { x, c, text, done } = blank();
  const { big, small, ink } = describe(r);

  // the flag, its emblem behind the stamp
  const [cx, cy] = [W / 2, 604];
  const size = 986 * art.flagSize;
  x.drawImage(flag, cx - size / 2, cy - size / 2, size, size);
  x.globalCompositeOperation = 'multiply';
  x.drawImage(cloth, 0, 0, W, H);
  x.globalCompositeOperation = 'source-over';

  // strong flags get paper behind the words
  if (art.bold) {
    x.fillStyle = '#fffdfa';
    x.fillRect(0, 1146, W, H - 1146);
    x.beginPath();
    x.roundRect(26, 32, 246, 86, 12);
    x.fill();
  }

  // the stamp
  const h = 1010;
  const w = (h * img.width) / img.height;
  x.save();
  x.translate(cx, cy);
  x.rotate(-0.035);
  x.shadowColor = 'rgba(40,8,8,.5)';
  x.shadowBlur = 38;
  x.shadowOffsetY = 20;
  x.drawImage(img, -w / 2, -h / 2, w, h);
  x.restore();

  x.textAlign = 'left';
  text(BRAND, 50, 92, `700 54px ${serif}`, c('navy'));
  const lw = x.measureText(BRAND).width;
  text('.', 50 + lw, 92, `700 54px ${serif}`, c('red'));

  // the postmark, stamped over the corner
  x.save();
  x.translate(874, 676);
  x.rotate(-0.16);
  postmark(x, ink, 176, 0.95, { over: art.name, under: longDay(r.date), big, small });
  x.restore();

  // who, how many points, and where to play
  x.textAlign = 'left';
  x.textBaseline = 'alphabetic';
  const room = explored ? 800 : 960;
  let name = 62;
  do x.font = `700 ${(name -= 2)}px ${serif}`;
  while (x.measureText(r.name).width > room);
  text(r.name, 56, 1210, `700 ${name}px ${serif}`, c('navy'));
  text(`${r.points} points`, 56, 1258, `700 36px ${sans}`, c('red-deep'));
  text(LINK_TEXT, 56, 1304, `600 30px ${sans}`, c('navy'));

  if (explored && colour && faded) {
    x.save();
    x.translate(958, 1236);
    x.rotate(0.05);
    x.shadowColor = 'rgba(40,8,8,.35)';
    x.shadowBlur = 14;
    x.shadowOffsetY = 6;
    x.fillStyle = '#fffdfa';
    x.fillRect(-70, -81, 140, 162);
    x.shadowColor = 'transparent';
    drawGrid(x, colour, faded, explored, -62, -73, 124, 146, 2);
    x.restore();
  }
  return done();
}
