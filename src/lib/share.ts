import { PIECES, type StampArt } from './maps';

const W = 1080;
const H = 1350; // Instagram's 4:5 portrait
const LINK = 'bharathshivashankar88.github.io/Wayknown';

const load = (src: string) =>
  new Promise<HTMLImageElement>((ok, fail) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = fail;
    i.src = src;
  });

const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(`--color-${name}`).trim();

/** Draws the share card in the browser: the sun, the stamp in front of it, the score and the dare. */
async function drawCard(o: { stamp: StampArt; level: string; pieces: number; country: string }): Promise<Blob> {
  const [washi, stamp] = await Promise.all([load(`${import.meta.env.BASE_URL}scenes/washi.webp`), load(o.stamp.src), document.fonts.ready]);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d')!;
  x.fillStyle = token('paper');
  x.fillRect(0, 0, W, H);
  x.drawImage(washi, 0, 0, W, W);
  x.drawImage(washi, 0, W, W, W);

  x.fillStyle = token('coral');
  x.beginPath();
  x.arc(W / 2, 470, 420, 0, Math.PI * 2);
  x.fill();

  x.save();
  x.translate(W / 2, 480);
  x.rotate(-0.045);
  x.shadowColor = 'rgba(23,46,60,.45)';
  x.shadowBlur = 50;
  x.shadowOffsetY = 26;
  const sh = 680;
  const sw = (sh * stamp.naturalWidth) / stamp.naturalHeight;
  x.drawImage(stamp, -sw / 2, -sh / 2, sw, sh);
  x.restore();

  const display = "'Fraunces Variable', Georgia, serif";
  const sans = "'Inter Variable', system-ui, sans-serif";
  const line = (text: string, y: number, size: number, font: string, weight: number, color: string) => {
    x.font = `${weight} ${size}px ${font}`;
    const w = x.measureText(text).width;
    if (w > W - 120) x.font = `${weight} ${Math.floor((size * (W - 120)) / w)}px ${font}`;
    x.fillStyle = color;
    x.fillText(text, W / 2, y);
  };
  x.textAlign = 'center';
  line(`I unfolded ${o.pieces} of ${PIECES}`, 1010, 92, display, 700, token('ink'));
  line(`pieces of ${o.country}`, 1104, 92, display, 700, token('ink'));
  line(`${o.level} level. How far can you open it?`, 1186, 42, sans, 600, token('coral-deep'));
  line(LINK, 1276, 34, sans, 500, token('ink-soft'));

  return new Promise((ok, fail) => c.toBlob((b) => (b ? ok(b) : fail(new Error('no image'))), 'image/png'));
}

/** Opens the phone's share sheet with the card, or saves the picture where sharing files isn't possible. */
export async function shareStamp(o: { stamp: StampArt; level: string; pieces: number; country: string }): Promise<'idle' | 'saved'> {
  const blob = await drawCard(o);
  const file = new File([blob], `wayknown-${o.country.toLowerCase().replace(/\s+/g, '-')}.png`, { type: 'image/png' });
  const text = `I unfolded ${o.pieces} of ${PIECES} pieces of ${o.country}. How far can you open it? https://${LINK}/`;
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text });
      return 'idle';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'idle'; // they closed the share sheet
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  return 'saved';
}
