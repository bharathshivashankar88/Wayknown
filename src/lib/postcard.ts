import { BRAND, LINK_TEXT, TAGLINE } from './brand';
import { STOP_COLOURS, type CountryArt } from './countries';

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
export async function drawPostcard(art: CountryArt, parts: number[]): Promise<Blob> {
  const css = getComputedStyle(document.documentElement);
  const c = (name: string) => css.getPropertyValue(`--color-${name}`).trim();
  const serif = "'Bitter Variable', Georgia, serif";
  const sans = "'Figtree Variable', system-ui, sans-serif";
  const logo = "'Outfit Variable', system-ui, sans-serif";
  const [blank, layers, minis] = await Promise.all([
    load(art.blank),
    Promise.all(parts.map((n) => load(art.parts[n - 1]))),
    Promise.all(art.minis.map((m, i) => load(parts.includes(i + 1) ? m.on : m.off))),
    ...[`700 40px ${serif}`, `600 40px ${sans}`, `700 40px ${logo}`].map((f) => document.fonts.load(f)),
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

  x.fillStyle = c('page');
  x.fillRect(0, 0, W, H);
  x.strokeStyle = c('navy');
  x.lineWidth = 4;
  x.beginPath();
  x.roundRect(34, 34, W - 68, H - 68, 40);
  x.stroke();

  x.textAlign = 'left';
  x.font = `700 62px ${logo}`;
  const lw = x.measureText(BRAND).width;
  text(BRAND, W / 2 - lw / 2 - 6, 118, `700 62px ${logo}`, c('navy'));
  text('.', W / 2 + lw / 2 - 6, 118, `700 62px ${logo}`, c('red'));

  // the stamp, its colours and its route
  const sw = 770;
  const k = sw / art.width;
  const sx = (W - sw) / 2;
  const sy = 150;
  x.save();
  x.shadowColor = 'rgba(70,45,10,.35)';
  x.shadowBlur = 16;
  x.shadowOffsetY = 7;
  x.drawImage(blank, sx, sy, sw, art.height * k);
  x.restore();
  for (const l of layers) x.drawImage(l, sx, sy, sw, art.height * k);
  art.route.forEach(([px, py], i) => {
    const dot = (r: number, fill: string) => {
      x.beginPath();
      x.arc(sx + px * k, sy + py * k, r * k, 0, Math.PI * 2);
      x.fillStyle = fill;
      x.fill();
    };
    dot(13.5, '#fdf3dd');
    dot(8.5, i <= parts.length ? STOP_COLOURS[i] : '#fffaf0');
    x.strokeStyle = '#3a2a1a';
    x.lineWidth = 2.6 * k;
    x.stroke();
  });

  // the small stamps, with their holes punched out of the card colour
  const m = 134;
  const gap = 18;
  const my = 912;
  const mx = (W - (m * 5 + gap * 4)) / 2;
  minis.forEach((img, i) => {
    const ox = mx + i * (m + gap);
    x.fillStyle = c('stamp');
    x.fillRect(ox, my, m, m + 4);
    x.fillStyle = c('page');
    for (let s = 0; s <= 8; s++) {
      const d = (s * m) / 8;
      for (const [hx, hy] of [[ox + d, my], [ox + d, my + m + 4], [ox, my + d], [ox + m, my + d]]) {
        x.beginPath();
        x.arc(hx, hy, 4.6, 0, Math.PI * 2);
        x.fill();
      }
    }
    x.drawImage(img, ox + 15, my + 15, m - 30, m - 26);
    x.strokeStyle = c('navy');
    x.lineWidth = 2;
    x.strokeRect(ox + 15, my + 15, m - 30, m - 26);
  });

  x.textAlign = 'center';
  text(`${art.name.toUpperCase()} · ${parts.length}/${art.parts.length}`, W / 2, 1140, `700 76px ${serif}`, c('navy'));
  text(TAGLINE, W / 2, 1206, `italic 700 46px ${sans}`, c('navy'));
  text(LINK_TEXT, W / 2, 1268, `600 34px ${sans}`, c('navy-soft'));

  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error('no picture'))), 'image/png'));
}
