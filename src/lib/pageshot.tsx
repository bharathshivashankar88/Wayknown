import sans from '@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2?url';
import serifItalic from '@fontsource-variable/source-serif-4/files/source-serif-4-latin-wght-italic.woff2?url';
import serif from '@fontsource-variable/source-serif-4/files/source-serif-4-latin-wght-normal.woff2?url';
import type { ReactElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';

import { LINK_TEXT } from './brand';
import { LOGO } from './logo';

const data = async (url: string) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url);
  const blob = await r.blob();
  return new Promise<string>((ok, fail) => {
    const f = new FileReader();
    f.onload = () => ok(String(f.result));
    f.onerror = fail;
    f.readAsDataURL(blob);
  });
};
const picture = async (src: string) => {
  const i = new Image();
  i.src = src;
  await i.decode();
  return i;
};

const W = 1080;
const H = 1350;

/** One page of the passport as a picture to share: the very drawing on screen, lying on its cover. */
export async function shoot(page: ReactElement, [light, dark]: string[], cover: boolean): Promise<Blob> {
  const box = document.createElement('div');
  const root = createRoot(box);
  flushSync(() => root.render(page));
  const svg = box.querySelector('svg')!.cloneNode(true) as SVGSVGElement;
  root.unmount();
  svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  svg.setAttribute('width', '1080');
  svg.setAttribute('height', '1500');

  // the paper is drawn first on its own: a picture inside a picture inside a picture is too much for some phones
  const back = [...svg.querySelectorAll('[data-back] image')].map((i) => ({ href: i.getAttribute('href')!, box: ['x', 'y', 'width', 'height'].map((k) => Number(i.getAttribute(k) ?? 0)), faint: Number(i.getAttribute('opacity') ?? 1) }));
  svg.querySelector('[data-back]')?.remove();
  const seen = new Map<string, Promise<string>>();
  await Promise.all(
    [...svg.querySelectorAll('image')].map(async (i) => {
      const href = i.getAttribute('href')!;
      if (!seen.has(href)) seen.set(href, data(href));
      i.setAttribute('href', await seen.get(href)!);
    }),
  );
  const faces = await Promise.all([
    ['Figtree Variable', sans, 'normal'],
    ['Source Serif 4 Variable', serif, 'normal'],
    ['Source Serif 4 Variable', serifItalic, 'italic'],
  ].map(async ([name, url, style]) => `@font-face{font-family:'${name}';font-style:${style};font-weight:200 900;src:url(${await data(url)}) format('woff2')}`));
  const css = document.createElementNS('http://www.w3.org/2000/svg', 'style');
  css.textContent = faces.join('');
  svg.prepend(css);
  const front = await picture(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const x = canvas.getContext('2d')!;
  const table = x.createRadialGradient(W * 0.3, H * 0.15, 0, W * 0.5, H * 0.5, H * 0.85);
  table.addColorStop(0, cover ? '#fbf3e0' : light);
  table.addColorStop(1, cover ? '#e6d3ab' : dark);
  x.fillStyle = table;
  x.fillRect(0, 0, W, H);

  const h = 1160;
  const w = h * 0.72;
  x.save();
  x.translate(W / 2, 48 + h / 2);
  x.rotate(cover ? -0.02 : 0);
  x.translate(-w / 2, -h / 2);
  const sheet = (inset: number) => {
    x.beginPath();
    x.roundRect(inset, inset, w - inset * 2, h - inset * 2, [6, 26, 26, 6]);
  };
  x.shadowColor = 'rgba(0,0,0,.45)';
  x.shadowBlur = 46;
  x.shadowOffsetY = 20;
  x.fillStyle = '#efe3c6';
  sheet(0);
  x.fill();
  x.shadowColor = 'transparent';
  sheet(0);
  x.clip();
  const k = w / 360;
  for (const b of back) {
    const img = await picture(b.href);
    const [bx, by, bw, bh] = b.box;
    // centred in its box and whole, as on screen
    const fit = Math.min(bw / img.naturalWidth, bh / img.naturalHeight);
    const [iw, ih] = [img.naturalWidth * fit, img.naturalHeight * fit];
    x.globalAlpha = b.faint;
    x.drawImage(img, (bx + (bw - iw) / 2) * k, (by + (bh - ih) / 2) * k, iw * k, ih * k);
  }
  x.globalAlpha = 1;
  // Safari may hand over the drawing before the pictures inside it are ready; the second time they are
  if (/^((?!chrome|android).)*safari/i.test(navigator.userAgent)) {
    document.createElement('canvas').getContext('2d')!.drawImage(front, 0, 0);
    await new Promise((r) => setTimeout(r, 350));
  }
  x.drawImage(front, 0, 0, w, h);
  const fold = x.createLinearGradient(0, 0, 60, 0);
  fold.addColorStop(0, 'rgba(60,40,10,.3)');
  fold.addColorStop(1, 'rgba(60,40,10,0)');
  x.fillStyle = fold;
  x.fillRect(0, 0, 60, h);
  x.restore();

  x.fillStyle = cover ? '#102b40' : '#faf3e5';
  x.save();
  x.translate(118, 1239);
  x.scale(0.235, 0.235);
  x.fill(new Path2D(LOGO.word));
  x.fillStyle = cover ? '#cb2919' : '#ff8a78';
  x.beginPath();
  x.arc(...LOGO.dot, 0, 2 * Math.PI);
  x.fill();
  x.restore();
  x.fillStyle = cover ? '#102b40' : '#faf3e5';
  x.textAlign = 'right';
  x.font = "italic 600 34px 'Source Serif 4 Variable', Georgia, serif";
  x.fillText('My unofficial passport', 958, 1272);
  x.font = "600 25px 'Figtree Variable', system-ui, sans-serif";
  x.fillText(LINK_TEXT, 958, 1306);
  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error('no picture'))), 'image/png'));
}
