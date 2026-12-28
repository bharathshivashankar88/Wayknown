import { ATLAS, PLACES } from './atlas';

/** The five stamp levels; `ink` is what the passport's entry stamps are pressed in. The rarer the answer, the rarer the stamp: 10 points per level. */
export const LEVELS = [
  { name: 'Common', ink: '#3d434a', colour: 'var(--color-common)', verdict: 'A popular pick. Rarer earns more.' },
  { name: 'Uncommon', ink: '#0c6a5c', colour: 'var(--color-uncommon)', verdict: 'A little off the beaten path.' },
  { name: 'Rare', ink: '#17479a', colour: 'var(--color-rare)', verdict: 'A rare find!' },
  { name: 'Epic', ink: '#5d2590', colour: 'var(--color-epic)', verdict: 'Hardly anyone says this!' },
  { name: 'Legendary', ink: '#7a4d08', colour: 'var(--color-legendary)', verdict: 'As rare as it gets!' },
];

/** Behind the share page: the ink each stamp is printed in. */
export const INKS = ['#4c5a63', '#0c6a5c', '#17479a', '#5d2590', '#1b1611'];
/** Folds of cloth, laid over a flag. */
export const CLOTH = `${import.meta.env.BASE_URL}art/cloth.webp`;

/** A playable country: one picture under faded squares, and five stamps. */
export type CountryArt = {
  name: string;
  width: number;
  height: number;
  /** The full picture, and the same picture faded for squares still closed. */
  colour: string;
  faded: string;
  /** The country's stamp on Home, in the same design for all; `thumb` is the small copy for lists. */
  cover: string;
  thumb: string;
  /** Its best known sight, cut out of the painting, for the globe. */
  landmark: string;
  /** Drawn as a map, not painted yet: no landmark. */
  map?: boolean;
  /** The flag, on a square with its emblem in the middle third. */
  flag: string;
  /** How tall the flag is drawn, in stamp heights. */
  flagSize: number;
  /** Strong colours to the edge: words on it need paper behind them. */
  bold?: boolean;
  /** For a day without a stamp. */
  none: string;
  /** Squares left open on Home before playing, to show what is underneath. */
  teaser: number[];
  /** Common to Legendary. `scene` is the square picture for the row under the map, `paper` the pattern of its level. */
  stamps: { name: string; src: string; small: string; scene: string; paper: string }[];
};

const base = `${import.meta.env.BASE_URL}art`;

/** The open countries. With all five places painted (art/build_covers.py). */
const PACKS = [
  { iso: 'IN', name: 'India', places: ['Taj Mahal', 'Hawa Mahal', 'Varanasi', 'Hampi', 'Root Bridges'], height: 1267 },
  { iso: 'IT', name: 'Italy', places: ['Colosseum', 'Venice', 'Manarola', 'Alberobello', 'Civita'], height: 1267 },
  { iso: 'EG', name: 'Egypt', places: ['Giza', 'Karnak', 'Abu Simbel', 'Siwa', 'White Desert'], height: 1267 },
  { iso: 'BR', name: 'Brazil', places: ['Sugarloaf', 'Iguaçu', 'Olinda', 'Lençóis', 'Amazon'], height: 1267 },
  { iso: 'MX', name: 'Mexico', places: ['Chichén Itzá', 'Guanajuato', 'Tulum', 'Hierve el Agua', 'Monarch forest'], height: 1267 },
];

const fromPainting = ({ iso, name, places, height }: (typeof PACKS)[number]): [string, CountryArt] => {
  const at = `${base}/${iso.toLowerCase()}`;
  return [
    iso,
    {
      name,
      width: 1080,
      height,
      colour: `${at}/colour.webp`,
      faded: `${at}/faded.webp`,
      cover: `${base}/cover/${iso.toLowerCase()}.webp`,
      thumb: `${base}/cover/${iso.toLowerCase()}-small.webp`,
      landmark: `${at}/landmark.webp`,
      flag: `${at}/flag.svg`,
      flagSize: 5.6,
      bold: true,
      none: `${at}/stamp-0.webp`,
      teaser: [9, 10],
      stamps: [1, 2, 3, 4, 5].map((n) => ({
        name: places[n - 1] ?? places[0],
        src: `${at}/stamp-${n}.webp`,
        small: `${at}/stamp-${n}-small.webp`,
        scene: `${at}/scene-${places[n - 1] ? n : 1}.webp`,
        paper: `${base}/jp/pattern-${n}.svg`,
      })),
    },
  ];
};

/** One engraved map, in every part, until the country has paintings. */
const fromMap = (iso: string, name: string): [string, CountryArt] => {
  if (PLACES[iso]) return fromPainting({ iso, name, places: PLACES[iso], height: 1267 });
  const [, art] = fromPainting({ iso, name, places: [name], height: 720 });
  return [iso, { ...art, width: 720, map: true, stamps: art.stamps.map((s) => ({ ...s, scene: art.stamps[0].scene })) }];
};

const COUNTRIES: Record<string, CountryArt> = {
  JP: {
    name: 'Japan',
    width: 1080,
    height: 1267,
    colour: `${base}/jp/colour.webp`,
    faded: `${base}/jp/faded.webp`,
    cover: `${base}/cover/jp.webp`,
    thumb: `${base}/cover/jp-small.webp`,
    landmark: `${base}/jp/landmark.webp`,
    flag: `${base}/jp/flag.svg`,
    flagSize: 2.8,
    none: `${base}/jp/stamp-0.webp`,
    teaser: [10, 13],
    stamps: ['Mount Fuji', 'Tokyo Tower', 'Fushimi Inari', 'Shirakawa-go', 'Yakushima'].map((name, i) => ({
      name,
      src: `${base}/jp/stamp-${i + 1}.webp`,
      small: `${base}/jp/stamp-${i + 1}-small.webp`,
      scene: `${base}/jp/scene-${i + 1}.webp`,
      paper: `${base}/jp/pattern-${i + 1}.svg`,
    })),
  },
  ...Object.fromEntries(PACKS.map(fromPainting)),
  ...Object.fromEntries(Object.entries(ATLAS).map(([iso, [name]]) => fromMap(iso, name))),
};

export const countryArt = (iso: string): CountryArt | null => COUNTRIES[iso.toUpperCase()] ?? null;
export const flagOf = (iso: string) => `${base}/flags/${iso.toLowerCase()}.svg`;
export const playable = Object.entries(COUNTRIES).map(([iso, art]) => ({ iso, art }));

/** Painted, but without questions yet: pages kept for them in the passport. */
export const COMING_SOON: { name: string; src: string }[] = [];
