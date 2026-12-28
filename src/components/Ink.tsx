import { ATLAS } from '../lib/atlas';
import { useId, type ReactNode } from 'react';

import { LEVELS } from '../lib/countries';
import type { Country } from './Been';

/**
 * Entry stamps, drawn around their own middle in the units of a passport page (360 by 500).
 * Everything is set in attributes, not classes, so a page can be saved as a picture just as it is.
 */
export const SERIF = "'Source Serif 4 Variable', Georgia, serif";
export const SANS = "'Figtree Variable', system-ui, sans-serif";
const ink = `${import.meta.env.BASE_URL}art/passport`;

export const T = ({ x = 0, y, s, w = 700, fill, font = SANS, anchor = 'middle', gap, max, italic, children }: { x?: number; y: number; s: number; w?: number; fill?: string; font?: string; anchor?: 'start' | 'middle' | 'end'; gap?: number; /** room there is for it */ max?: number; italic?: boolean; children: string }) => {
  // a rough width is enough to know when a long name has to be set smaller
  const wide = children.length * (s * 0.57 + (gap ?? 0));
  const size = max && wide > max ? (s * max) / wide : s;
  return (
    <text x={x} y={y} fontSize={size} fontWeight={w} fontFamily={font} fontStyle={italic ? 'italic' : undefined} textAnchor={anchor} letterSpacing={gap} fill={fill} stroke="none">
      {children}
    </text>
  );
};

const oval = (rx: number, ry: number) => `M${-rx} 0A${rx} ${ry} 0 1 1 ${rx} 0A${rx} ${ry} 0 1 1 ${-rx} 0Z`;
const box = (w: number, h: number, r: number) => `M${-w + r} ${-h}H${w - r}Q${w} ${-h} ${w} ${-h + r}V${h - r}Q${w} ${h} ${w - r} ${h}H${-w + r}Q${-w} ${h} ${-w} ${h - r}V${-h + r}Q${-w} ${-h} ${-w + r} ${-h}Z`;
const hexagon = (w: number, h: number) => `M${-w} 0L${-w * 0.68} ${-h}H${w * 0.68}L${w} 0L${w * 0.68} ${h}H${-w * 0.68}Z`;
const gate = (w: number, h: number) => `M${-w} ${h}V${-h + w}A${w} ${w} 0 0 1 ${w} ${-h + w}V${h}Z`;
const ticket = (w: number, h: number, r: number) => `M${-w + r} ${-h}H${w - r}A${r} ${r} 0 0 0 ${w} ${-h + r}V${h - r}A${r} ${r} 0 0 0 ${w - r} ${h}H${-w + r}A${r} ${r} 0 0 0 ${-w} ${h - r}V${-h + r}A${r} ${r} 0 0 0 ${-w + r} ${-h}Z`;
const seal = (r: number) =>
  Array.from({ length: 40 }, (_, i) => {
    const a = (i * Math.PI) / 20;
    const b = ((i + 0.5) * Math.PI) / 20;
    return `${i ? 'Q' : 'M'}${i ? `${(Math.cos(a - Math.PI / 40) * (r + 3)).toFixed(1)} ${(Math.sin(a - Math.PI / 40) * (r + 3)).toFixed(1)} ` : ''}${(Math.cos(b - Math.PI / 40) * r).toFixed(1)} ${(Math.sin(b - Math.PI / 40) * r).toFixed(1)}`;
  }).join('') + 'Z';

/** The outline of each level's stamp, Common to Legendary: box, oval, hexagon, gate, seal. */
const SHAPES = [box(74, 49, 8), oval(77, 53), hexagon(78, 53), gate(53, 64), seal(61)];
/** How large they are pressed on a page */
export const SIZE = 0.92;
/** Half their width and height, for the buttons laid over them. */
export const SIZES = [
  [74, 49],
  [77, 53],
  [78, 53],
  [53, 64],
  [64, 64],
];

/** How border posts write a date: 27 DEC 2026 */
export const stampDate = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace('Sept', 'Sep').toUpperCase();

type EntryProps = { level: number; iso: string; name: string; place: string; date: string };

/** What each shape has room for: where its lines of words stand, and how wide they may be */
const LINES = [
  { country: -23, date: 7, place: 24.5, level: 38, wide: 124, rule: 62 },
  { country: -26, date: 5, place: 22.5, level: 35.5, wide: 104, rule: 66 },
  { country: -26, date: 6, place: 23.5, level: 38, wide: 112, rule: 62 },
  { country: -18, date: 14, place: 34, level: 50, wide: 92, rule: 44 },
];
const PLANE = 'M20 12.500c0-1-1-1.500-2-1.500h-4.500L9 4H7.200l2 7H5L3.500 9H2l1 3.500L2 16h1.500L5 14h4.200l-2 7H9l4.500-7H18c1 0 2-.5 2-1.500z';

/** The stamp of one level, as a border officer has it: one ink, a frame, the country, the day, the place. Legendary is a seal of gold foil. */
export function EntryStamp({ level, iso, name, place, date }: EntryProps) {
  const id = useId().replace(/[^a-z0-9]/gi, '');
  const when = stampDate(date);
  const country = name.toUpperCase();
  if (level < 5) {
    const colour = LEVELS[level - 1].ink;
    const at = LINES[level - 1];
    return (
      <g fill={colour} stroke={colour}>
        <path d={SHAPES[level - 1]} fill="none" strokeWidth="2.400" strokeLinejoin="round" />
        {level === 4 && <path d={PLANE} transform="translate(-11 -56) scale(0.950)" stroke="none" />}
        <T y={at.country} s={15} max={at.wide - (level === 2 ? 20 : 0)} gap={1.5}>
          {country}
        </T>
        <path d={`M${-at.rule} ${at.date - 19}H${at.rule}M${-at.rule} ${at.date + 6}H${at.rule}`} strokeWidth="1.100" />
        <T y={at.date} s={18.5} max={at.wide} gap={0.5}>
          {when}
        </T>
        <T y={at.place} s={11} w={600} max={at.wide}>
          {place}
        </T>
        <T y={at.level} s={9.5} max={at.wide - 30} gap={1}>
          {LEVELS[level - 1].name.toUpperCase()}
        </T>
      </g>
    );
  }
  const picture = (x: number, y: number, size: number, clip: string) => (
    <>
      <clipPath id={`c${id}`}>
        <path d={clip} />
      </clipPath>
      <image href={`${ink}/${iso.toLowerCase()}-${iso in ATLAS ? 'mark' : 5}.webp`} x={x} y={y} width={size} height={size} clipPath={`url(#c${id})`} preserveAspectRatio="xMidYMid slice" />
    </>
  );
  return (
    <g>
      <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
        {['#8a5a06', '#f6dc8a', '#c08a1e', '#fff3bf', '#b57c14', '#f0cf70', '#8a5a06'].map((c, i) => (
          <stop key={i} offset={i / 6} stopColor={c} />
        ))}
      </linearGradient>
      <path d={SHAPES[4]} fill="#5a3a06" opacity="0.300" transform="translate(1.500 3)" />
      <path d={SHAPES[4]} fill={`url(#g${id})`} stroke="#7a4d08" strokeWidth="0.800" />
      <circle r="55" fill="none" stroke="#7a4d08" strokeWidth="1" />
      <circle r="39" fill="#fdf0c4" stroke="#7a4d08" strokeWidth="1.400" />
      {picture(-38, -38, 76, oval(38, 38))}
      <path id={`t${id}`} d="M-43.500 0A43.500 43.500 0 0 1 43.500 0" fill="none" />
      <path id={`b${id}`} d="M-51 0A51 51 0 0 0 51 0" fill="none" />
      {[
        ['t', `LEGENDARY  ${country}`],
        ['b', place.toUpperCase()],
      ].map(([k, words]) => (
        <text key={k} fontFamily={SANS} fontWeight="800" fontSize="10" letterSpacing="0.600" textAnchor="middle" fill="#3f2703">
          <textPath href={`#${k}${id}`} startOffset="50%">
            {words}
          </textPath>
        </text>
      ))}
      <path d="M-50 16H50L45 23.500L50 31H-50L-45 23.500Z" fill="#3f2703" />
      <T y={27.500} s={11.5} fill="#ffe9a8" gap={0.7}>{when}</T>
    </g>
  );
}

const WAYS = [
  // by air, by sea, by road
  'M20 12.500c0-1-1-1.500-2-1.500h-4.500L9 4H7.200l2 7H5L3.500 9H2l1 3.500L2 16h1.500L5 14h4.200l-2 7H9l4.500-7H18c1 0 2-.5 2-1.500z',
  'M3 14h18l-3 6H6zM11 3h2v9h-2zM14 5l6 7h-6zM10 6v6H5z',
  'M4 11l2-5h12l2 5v7h-3v-2H7v2H4zM7.500 8l-1 3h11l-1-3z',
];

/** One country visited: its true outline, hatched, in the ink of a border post. No date, because the player gave none. */
export function VisitStamp({ c, n, ink: colour }: { c: Country; n: number; ink: string }) {
  const id = useId().replace(/[^a-z0-9]/gi, '');
  const kind = [0, 1, 2, 3, 4, 5][(n * 5 + c.name.length) % 6];
  const words = c.name.split(' ');
  // long names take two lines, split where they are most even
  const lines =
    c.name.length > 12 && words.length > 1
      ? words.slice(1).reduce(
          (best, _, i) => {
            const pair = [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')];
            return Math.max(...pair.map((l) => l.length)) < Math.max(...best.map((l) => l.length)) ? pair : best;
          },
          [c.name],
        )
      : [c.name];
  const outline = [box(52, 42, 7), oval(50, 50), oval(56, 43), hexagon(57, 46), gate(42, 52), ticket(53, 42, 9)][kind];
  const inner = [box(48, 38, 4), oval(45.5, 45.5), oval(51.5, 38.5), hexagon(52, 42), gate(38, 48), ticket(49, 38, 9)][kind];
  const top = [-35, -37, -34, -36, -40, -35][kind];
  const size = [44, 44, 40, 44, 44, 44][kind];
  const foot = [26, 24, 22, 26, 34, 26][kind];
  const room = [88, 74, 78, 78, 70, 82][kind];
  return (
    <g fill={colour} stroke={colour}>
      <pattern id={id} width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
        <path d="M0 0H3" strokeWidth="2.200" stroke={colour} />
      </pattern>
      <path d={outline} fill="none" strokeWidth="2.400" strokeLinejoin="round" />
      <path d={inner} fill="none" strokeWidth="0.900" strokeDasharray={kind % 2 ? '7 1.500' : undefined} />
      <g transform={`translate(${-size / 2} ${top}) scale(${size / 100})`}>
        <path d={c.shape} fill={`url(#${id})`} fillRule="evenodd" strokeWidth="2.600" strokeLinejoin="round" />
      </g>
      <path d={WAYS[n % 3]} transform={`translate(${kind === 1 || kind === 4 ? 21 : 27} ${kind === 4 ? 2 : -20}) scale(0.620)`} stroke="none" />
      {lines.map((l, i) => (
        <T key={l} y={foot + (i - (lines.length - 1) / 2) * 12.5} s={13.5} max={room} font={SERIF}>
          {l}
        </T>
      ))}
    </g>
  );
}

/** Ink that didn't take everywhere: everything inside looks pressed by hand. */
export const Worn = ({ children }: { children: ReactNode }) => {
  const id = useId().replace(/[^a-z0-9]/gi, '');
  return (
    <>
      <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="360" height="500">
        <image href={`${ink}/worn.webp`} width="360" height="500" preserveAspectRatio="none" />
      </mask>
      <g mask={`url(#${id})`} style={{ mixBlendMode: 'multiply' }}>
        {children}
      </g>
    </>
  );
};
