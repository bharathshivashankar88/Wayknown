import { BRAND, LINK_TEXT, TAGLINE } from './brand';
import type { DayResult } from './api';
import { LEVELS, type CountryArt } from './countries';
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

/** A blank card: page colour, navy border and logo. */
function card() {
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
  const done = () => new Promise<Blob>((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error('no picture'))), 'image/png'));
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
  const mh = 890;
  const mw = (mh * art.width) / art.height;
  const gap = 12;
  const sh = (mh - gap * 4) / 5;
  const sw = (sh * 560) / 1130;
  const mx = (W - mw - 22 - sw) / 2;
  const my = 160;
  drawGrid(x, colour, faded, day.explored, mx, my, mw, mh, 7);

  stamps.forEach((img, i) => {
    const y = my + i * (sh + gap);
    const px = mx + mw + 22;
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
 * The picture players share: the rarest stamp of the day, large, with its level and a postmark for their rank.
 * The map is a small detail in the corner, when we know which squares are open.
 */
export async function drawStamp(art: CountryArt, r: DayResult, explored?: number[]): Promise<Blob> {
  const [img, colour, faded] = await Promise.all([load(art.stamps[(r.stamp ?? 1) - 1].src), explored && load(art.colour), explored && load(art.faded), fonts()]);
  const { x, c, text, shadow, done } = card();
  const { big, small, ink } = describe(r);

  // the stamp, as tall as the card allows
  const h = 960;
  const w = (h * img.width) / img.height;
  x.save();
  x.translate(100 + w / 2, 660);
  x.rotate(-0.03);
  if (!r.stamp) x.globalAlpha = 0.25;
  shadow(true);
  x.drawImage(img, -w / 2, -h / 2, w, h);
  shadow(false);
  x.restore();

  // its level, in the level's own colour
  const right = 805;
  const level = r.stamp ? LEVELS[r.stamp - 1].name : 'No stamp';
  const fit = (t: string, max: number, from: number, face: string) => {
    let px = from;
    do x.font = `${face.replace('#', String(px))}`;
    while (x.measureText(t).width > max && (px -= 2));
    return x.font;
  };
  x.textAlign = 'center';
  text(level, right, 268, fit(level, 390, 92, `700 #px ${serif}`), r.stamp ? c(level.toLowerCase()) : c('navy-soft'));
  text(r.stamp ? `${art.name} stamp` : 'today', right, 322, `600 38px ${sans}`, c('navy'));
  text(`${r.points} points`, right, 408, `700 56px ${serif}`, c('navy'));

  if (explored && colour && faded) {
    drawGrid(x, colour, faded, explored, right - 110, 452, 220, 258, 3);
  }

  // the postmark: a paper disc so it reads on any picture, two rings, words around
  x.save();
  x.translate(right - 22, 945);
  x.rotate(-0.16);
  const R = 208;
  x.globalAlpha = 0.93;
  x.fillStyle = c('page');
  x.beginPath();
  x.arc(0, 0, R + 10, 0, Math.PI * 2);
  x.fill();
  x.globalAlpha = 1;
  x.strokeStyle = ink;
  for (const [radius, line] of [
    [R, 8],
    [R - 58, 4],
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
    x.font = `700 35px ${sans}`;
    x.fillStyle = ink;
    const step = (ch: string) => ((x.measureText(ch).width + 3) / (R - 29)) * outward;
    let at = middle - [...words].reduce((sum, ch) => sum + step(ch), 0) / 2;
    for (const ch of words) {
      at += step(ch) / 2;
      x.save();
      x.rotate(at);
      x.translate(0, -(R - 29) * outward);
      x.fillText(ch, 0, 2);
      x.restore();
      at += step(ch) / 2;
    }
  };
  around(art.name, 0, 1);
  around(day, 0, -1);
  let size = 82;
  do x.font = `700 ${(size -= 2)}px ${serif}`;
  while (x.measureText(big).width > 262);
  text(big, 0, -14, `700 ${size}px ${serif}`, ink);
  text(small, 0, 44, `700 31px ${sans}`, ink);
  x.restore();

  x.textAlign = 'center';
  text(r.name, W / 2, 1232, `700 52px ${serif}`, c('navy'));
  text(LINK_TEXT, W / 2, 1284, `600 32px ${sans}`, c('navy-soft'));
  return done();
}
