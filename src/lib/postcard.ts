import { BRAND, LINK_TEXT, TAGLINE } from './brand';
import type { DayResult } from './api';
import { CLOTH, type CountryArt } from './countries';
import { COLUMNS, ROWS, squaresOf } from './grid';
import { describe } from './result';

const W = 1080;
const H = 1350; // Instagram's 4:5 portrait

const load = (src: string) =>
  new Promise<HTMLImageElement>((ok, fail) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = fail;
    i.src = src;
  });

const serif = "'Source Serif 4 Variable', Georgia, serif";
const sans = "'Figtree Variable', system-ui, sans-serif";
const fonts = () => Promise.all([`700 40px ${serif}`, `italic 600 40px ${serif}`, `700 40px ${sans}`].map((f) => document.fonts.load(f)));

/** An empty picture and the few tools to draw on it. */
function blank() {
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

/** A blank card: page colour, navy border and logo. */
function card() {
  const { x, c, text, done } = blank();
  const shadow = (on: boolean) => {
    x.shadowColor = on ? 'rgba(70,45,10,.35)' : 'transparent';
    x.shadowBlur = on ? 14 : 0;
    x.shadowOffsetY = on ? 6 : 0;
  };
  x.fillStyle = c('page');
  x.fillRect(0, 0, W, H);
  x.strokeStyle = c('navy');
  x.lineWidth = 4;
  x.beginPath();
  x.roundRect(34, 34, W - 68, H - 68, 40);
  x.stroke();
  x.textAlign = 'left';
  x.font = `700 68px ${serif}`;
  const lw = x.measureText(BRAND).width;
  text(BRAND, W / 2 - lw / 2 - 8, 122, `700 68px ${serif}`, c('navy'));
  text('.', W / 2 + lw / 2 - 8, 122, `700 68px ${serif}`, c('red'));
  return { x, c, text, shadow, done };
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

/** Draws the postcard in the browser. The same picture is previewed, shared and saved. */
export async function drawPostcard(art: CountryArt, day: { explored: number[]; counts: number[]; points: number }): Promise<Blob> {
  const { x, c, text, shadow, done } = card();
  const [colour, faded, stamps] = await Promise.all([
    load(art.colour),
    load(art.faded),
    Promise.all(art.stamps.map((s) => load(s.src))),
    fonts(),
  ]);

  // the map on the left, the five stamps in a column on the right
  // (a wide map fills the card, with the stamps in a row under it)
  const wide = art.width > art.height;
  const mw = wide ? 850 : (890 * art.width) / art.height;
  const mh = (mw * art.height) / art.width;
  const gap = 12;
  const sh = wide ? 890 - mh - 22 : (mh - gap * 4) / 5;
  const sw = (sh * 560) / 1130;
  const mx = wide ? (W - mw) / 2 : (W - mw - 22 - sw) / 2;
  const my = 160;
  drawGrid(x, colour, faded, day.explored, mx, my, mw, mh, 7);

  stamps.forEach((img, i) => {
    const y = wide ? my + mh + 22 : my + i * (sh + gap);
    const px = wide ? (W - sw * 5 - 60 * 4) / 2 + i * (sw + 60) : mx + mw + 22;
    if (!day.counts[i]) x.globalAlpha = 0.2;
    shadow(day.counts[i] > 0);
    x.drawImage(img, px, y, sw, sh);
    x.globalAlpha = 1;
    shadow(false);
    if (day.counts[i] > 1) {
      x.beginPath();
      x.arc(px + sw - 4, y + sh - 12, 22, 0, Math.PI * 2);
      x.fillStyle = c('navy');
      x.fill();
      x.textAlign = 'center';
      text(`×${day.counts[i]}`, px + sw - 4, y + sh - 3, `700 25px ${sans}`, c('page'));
    }
  });

  x.textAlign = 'center';
  text(`${art.name} ${day.explored.length}/${ROWS}, ${day.points} points`, W / 2, 1142, `700 66px ${serif}`, c('navy'));
  text(TAGLINE, W / 2, 1210, `italic 600 46px ${serif}`, c('navy'));
  text(LINK_TEXT, W / 2, 1270, `600 33px ${sans}`, c('navy-soft'));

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
  const R = 176;
  x.globalAlpha = 0.95;
  x.fillStyle = '#fffdfa';
  x.beginPath();
  x.arc(0, 0, R + 10, 0, Math.PI * 2);
  x.fill();
  x.globalAlpha = 1;
  x.strokeStyle = ink;
  for (const [radius, line] of [
    [R, 7],
    [R - 50, 3.5],
  ]) {
    x.lineWidth = line;
    x.beginPath();
    x.arc(0, 0, radius, 0, Math.PI * 2);
    x.stroke();
  }
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  const day = new Date(`${r.date}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const around = (words: string, middle: number, outward: 1 | -1) => {
    x.font = `700 30px ${sans}`;
    x.fillStyle = ink;
    const step = (ch: string) => ((x.measureText(ch).width + 2.5) / (R - 25)) * outward;
    let at = middle - [...words].reduce((sum, ch) => sum + step(ch), 0) / 2;
    for (const ch of words) {
      at += step(ch) / 2;
      x.save();
      x.rotate(at);
      x.translate(0, -(R - 25) * outward);
      x.fillText(ch, 0, 2);
      x.restore();
      at += step(ch) / 2;
    }
  };
  around(art.name, 0, 1);
  around(day, 0, -1);
  let px = 74;
  do x.font = `700 ${(px -= 2)}px ${serif}`;
  while (x.measureText(big).width > 224);
  text(big, 0, -13, `700 ${px}px ${serif}`, ink);
  text(small, 0, 38, `700 27px ${sans}`, ink);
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
