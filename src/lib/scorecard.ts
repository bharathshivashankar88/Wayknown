import { BRAND, LINK_TEXT } from './brand';
import { countryArt, flagOf } from './countries';
import type { GameState } from './api';
import { art, nameOf, wayScore } from '../games/games';
import { blank, fonts, H, load, sans, serif, W } from './postcard';

/** Where the sight stands in each country's painting, from the top (0) to the bottom (1) */
const FOCUS: Record<string, number> = { FR: 0.44, ES: 0.42, TH: 0.42, AU: 0.47, GB: 0.44, TR: 0.53, GR: 0.54, AE: 0.46, US: 0.38, CN: 0.57, VN: 0.44, CH: 0.39, PT: 0.6, SG: 0.51, ID: 0.47, MA: 0.45, DE: 0.38, PE: 0.44, NL: 0.36, JO: 0.49, KR: 0.56, NP: 0.48, LK: 0.46, NZ: 0.5, ZA: 0.5, KE: 0.53, TZ: 0.51, IS: 0.5, NO: 0.5, CA: 0.46, AT: 0.53, IE: 0.53, CZ: 0.53, HR: 0.51, HU: 0.46, PL: 0.54, SE: 0.49, FI: 0.53, MY: 0.53, PH: 0.5, KH: 0.49, AR: 0.48, CL: 0.46, CO: 0.51, CU: 0.46, CR: 0.48, IN: 0.46, IT: 0.43, EG: 0.47, BR: 0.37, MX: 0.47, JP: 0.36 };
const MAPS = import.meta.glob<{ default: { w: number; h: number; land: string } }>('../games/maps/*.json');

const GOLD = '#b5842a';
const PAPER = '#fbf1dc';

/** A sheet of paper with the holes of a stamp along its edges, on a canvas of its own so that its shadow follows them. */
function perforated(w: number, h: number, hole: number, paint: (x: CanvasRenderingContext2D) => void) {
  const sheet = document.createElement('canvas');
  sheet.width = w;
  sheet.height = h;
  const x = sheet.getContext('2d')!;
  paint(x);
  x.globalCompositeOperation = 'destination-out';
  const along = (length: number, put: (at: number) => void) => {
    const n = Math.round(length / (hole * 3.1));
    for (let i = 0; i <= n; i++) put((i * length) / n);
  };
  const dot = (px: number, py: number) => {
    x.beginPath();
    x.arc(px, py, hole, 0, Math.PI * 2);
    x.fill();
  };
  along(w, (at) => (dot(at, 0), dot(at, h)));
  along(h, (at) => (dot(0, at), dot(w, at)));
  return sheet;
}

/** A country's Way Score to send to friends: its painting as a big stamp, the score, and how each game went. Portrait, so it fills a phone in a chat or a feed. */
export async function drawScore(iso: string, games: GameState[], name: string): Promise<Blob> {
  const country = countryArt(iso)!;
  const [painting, flag, map, ...pics] = await Promise.all([load(country.colour), load(flagOf(iso)), MAPS[`../games/maps/${iso}.json`]?.().then((m) => m.default), ...games.map((g) => load(art(g.game))), fonts()]);
  const { x, c, text, done } = blank();
  const fit = (t: string, room: number, size: number, font: (px: number) => string) => {
    let px = size;
    do x.font = font(px--);
    while (x.measureText(t).width > room && px > 10);
    return font(px + 1);
  };
  const shadow = (blur: number) => {
    x.shadowColor = blur ? 'rgba(70,45,10,.4)' : 'transparent';
    x.shadowBlur = blur;
    x.shadowOffsetY = blur / 2.6;
  };

  // cream paper in a double gold frame with cut corners
  x.fillStyle = PAPER;
  x.fillRect(0, 0, W, H);
  x.strokeStyle = GOLD;
  for (const [inset, notch, width] of [
    [24, 34, 5],
    [37, 36, 2],
  ]) {
    const [l, t, r, b] = [inset, inset, W - inset, H - inset];
    x.beginPath();
    x.moveTo(l + notch, t);
    x.arc(r, t, notch, Math.PI, Math.PI / 2, true);
    x.arc(r, b, notch, -Math.PI / 2, Math.PI, true);
    x.arc(l, b, notch, 0, -Math.PI / 2, true);
    x.arc(l, t, notch, Math.PI / 2, 0, true);
    x.closePath();
    x.lineWidth = width;
    x.stroke();
  }

  // the name of the game, the country and its flag
  const line = 124;
  text(BRAND, 74, line, `700 66px ${serif}`, c('navy'));
  text('.', 74 + x.measureText(BRAND).width, line, `700 66px ${serif}`, c('red'));
  x.drawImage(flag, 926, line - 53, 80, 60);
  x.strokeStyle = 'rgba(16,43,64,.35)';
  x.lineWidth = 1.5;
  x.strokeRect(926, line - 53, 80, 60);
  x.textAlign = 'right';
  const title = country.name.toUpperCase();
  text(title, 906, line, fit(title, 424, 62, (px) => `700 ${px}px ${serif}`), c('navy'));
  x.textAlign = 'left';

  // the painting, as a stamp
  const [sw, sh] = [956, 604];
  const [pw, ph] = [sw - 56, sh - 56];
  const cut = (painting.width * ph) / pw;
  const from = Math.max(0, Math.min(painting.height - cut, painting.height * (FOCUS[iso] ?? 0.45) - cut / 2));
  const stamp = perforated(sw, sh, 9, (s) => {
    s.fillStyle = '#fffaf0';
    s.fillRect(0, 0, sw, sh);
    s.fillStyle = c('teal');
    s.fillRect(20, 20, sw - 40, sh - 40);
    s.drawImage(painting, 0, from, painting.width, cut, 28, 28, pw, ph);
  });
  shadow(24);
  x.drawImage(stamp, 62, 160);
  shadow(0);

  // the country's outline in pale gold, and the score over it
  const score = wayScore(games);
  if (map) {
    const k = Math.min(500 / map.w, 232 / map.h);
    x.save();
    x.translate(322 - (map.w * k) / 2, 910 - (map.h * k) / 2);
    x.scale(k, k);
    const land = new Path2D(map.land);
    x.globalAlpha = 0.3;
    x.fillStyle = '#d9ad55';
    x.fill(land, 'evenodd');
    x.globalAlpha = 0.6;
    x.strokeStyle = GOLD;
    x.lineWidth = 2 / k;
    x.stroke(land);
    x.restore();
  }
  const big = `${score}`;
  const font = fit(big, 396, 238, (px) => `700 ${px}px ${serif}`);
  x.font = font;
  const width = x.measureText(big).width;
  x.font = `700 108px ${serif}`;
  const left = 322 - (width + 10 + x.measureText('%').width) / 2;
  text(big, left, 992, font, c('red'));
  text('%', left + width + 10, 914, `700 108px ${serif}`, c('red'));

  x.textAlign = 'center';
  const mid = 806;
  if (name) text(`${name}’s`, mid, 846, fit(`${name}’s`, 390, 44, (px) => `600 ${px}px ${serif}`), c('navy'));
  text('Way Score', mid, name ? 906 : 884, `italic 700 68px ${serif}`, c('navy'));
  x.strokeStyle = GOLD;
  x.fillStyle = GOLD;
  x.lineWidth = 2.5;
  for (const side of [-1, 1]) {
    x.beginPath();
    x.moveTo(mid + side * 28, 940);
    x.lineTo(mid + side * 186, 940);
    x.stroke();
  }
  x.beginPath();
  for (let i = 0; i < 16; i++) x.lineTo(mid + Math.sin((i * Math.PI) / 8) * (i % 2 ? 5 : i % 4 ? 11 : 19), 940 - Math.cos((i * Math.PI) / 8) * (i % 2 ? 5 : i % 4 ? 11 : 19));
  x.fill();
  text('Can you beat me?', mid, 1000, `italic 700 50px ${serif}`, c('teal'));

  // one small stamp for each game
  const gap = 14;
  const tw = (956 - gap * (games.length - 1)) / games.length;
  const th = 206;
  games.forEach((g, i) => {
    const px = 62 + i * (tw + gap);
    const tile = perforated(Math.round(tw), th, 6, (s) => {
      s.fillStyle = '#fffdf7';
      s.fillRect(0, 0, tw, th);
      s.strokeStyle = c('teal');
      s.lineWidth = 3;
      s.strokeRect(13, 13, tw - 26, th - 26);
      const pic = pics[i] as HTMLImageElement;
      const k = Math.min((tw - 50) / pic.width, 84 / pic.height);
      s.globalCompositeOperation = 'multiply';
      if (!g.ever) s.globalAlpha = 0.35;
      s.drawImage(pic, (tw - pic.width * k) / 2, 20 + (84 - pic.height * k) / 2, pic.width * k, pic.height * k);
    });
    shadow(9);
    x.drawImage(tile, px, 1040);
    shadow(0);
    const label = nameOf(g.game);
    // a long name on a narrow stamp takes two lines
    const half = tw < 200 && label.length > 16 ? label.lastIndexOf(' ', 9) : 0;
    const lines = half ? [label.slice(0, half), label.slice(half + 1)] : [label];
    lines.forEach((l, n) => text(l, px + tw / 2, 1176 - (half ? 14 - n * 21 : 0), fit(l, tw - 34, half ? 22 : 25, (size) => `italic 600 ${size}px ${serif}`), c('navy')));
    text(g.ever ? `${g.best}%` : '–', px + tw / 2, 1222, `700 42px ${serif}`, g.ever ? c('red') : c('navy-soft'));
  });

  text(LINK_TEXT, W / 2, 1290, fit(LINK_TEXT, 860, 32, (px) => `700 ${px}px ${sans}`), c('navy'));
  return done();
}
