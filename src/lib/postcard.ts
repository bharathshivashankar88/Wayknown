import { BRAND, LINK_TEXT, TAGLINE } from './brand';
import type { CountryArt } from './countries';
import { COLUMNS, ROWS, squaresOf } from './grid';

const W = 1080;
const H = 1350; // Instagram's 4:5 portrait

const load = (src: string) =>
  new Promise<HTMLImageElement>((ok, fail) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = fail;
    i.src = src;
  });

/** Draws the postcard in the browser. The same picture is previewed, shared and saved. */
export async function drawPostcard(art: CountryArt, day: { explored: number[]; counts: number[]; points: number }): Promise<Blob> {
  const css = getComputedStyle(document.documentElement);
  const c = (name: string) => css.getPropertyValue(`--color-${name}`).trim();
  const serif = "'Source Serif 4 Variable', Georgia, serif";
  const sans = "'Figtree Variable', system-ui, sans-serif";
  const [colour, faded, stamps] = await Promise.all([
    load(art.colour),
    load(art.faded),
    Promise.all(art.stamps.map((s) => load(s.src))),
    ...[`700 40px ${serif}`, `600 40px ${sans}`].map((f) => document.fonts.load(f)),
  ]);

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

  // the map on the left, the five stamps in a column on the right
  const mh = 890;
  const mw = (mh * art.width) / art.height;
  const gap = 12;
  const sh = (mh - gap * 4) / 5;
  const sw = (sh * 560) / 1130;
  const mx = (W - mw - 22 - sw) / 2;
  const my = 160;
  const open = new Set(day.explored.flatMap(squaresOf));
  const between = 7;
  const tw = (mw - between * (COLUMNS - 1)) / COLUMNS;
  const th = (mh - between * (ROWS - 1)) / ROWS;
  for (let i = 0; i < COLUMNS * ROWS; i++) {
    const [col, row] = [i % COLUMNS, Math.floor(i / COLUMNS)];
    const img = open.has(i) ? colour : faded;
    const [iw, ih] = [img.width / COLUMNS, img.height / ROWS];
    x.drawImage(img, col * iw, row * ih, iw, ih, mx + col * (tw + between), my + row * (th + between), tw, th);
  }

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

  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error('no picture'))), 'image/png'));
}
