/** The five stamp levels. The rarer the answer, the rarer the stamp: 10 points per level. */
export const LEVELS = [
  { name: 'Common', colour: 'var(--color-common)' },
  { name: 'Uncommon', colour: 'var(--color-uncommon)' },
  { name: 'Rare', colour: 'var(--color-rare)' },
  { name: 'Epic', colour: 'var(--color-epic)' },
  { name: 'Legendary', colour: 'var(--color-legendary)' },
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
  /** The country's stamp on Home, in the same design for all. */
  cover: string;
  /** Its best known sight, cut out of the painting, for the globe. */
  landmark: string;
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

/** The open countries. Five places when all are painted (art/build_covers.py), one until then (art/build_country.py). */
const PACKS = [
  { iso: 'IN', name: 'India', places: ['Taj Mahal', 'Hawa Mahal', 'Varanasi', 'Hampi', 'Root Bridges'], height: 1267, line: 'Night trains, street food and a festival on every corner.' },
  { iso: 'IT', name: 'Italy', places: ['Colosseum', 'Venice', 'Manarola', 'Alberobello', 'Civita'], height: 1267, line: 'Emperors, painters, and nobody agrees about the pasta.' },
  { iso: 'EG', name: 'Egypt', places: ['Giza', 'Karnak', 'Abu Simbel', 'Giza', 'Giza'], height: 1267, line: 'Open a tomb, meet a god, then follow the smell of dinner.' },
  { iso: 'BR', name: 'Brazil', places: ['Rio de Janeiro'], height: 881, line: 'Something moves in the forest. Somewhere, a crowd roars.' },
  { iso: 'MX', name: 'Mexico', places: ['Cholula'], height: 876, line: 'Marigolds, midnight tacos and pyramids in the jungle.' },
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
        scene: `${at}/scene-${n}.webp`,
        paper: `${base}/jp/pattern-${n}.svg`,
      })),
    },
  ];
};

const COUNTRIES: Record<string, CountryArt> = {
  JP: {
    name: 'Japan',
    width: 1080,
    height: 1267,
    colour: `${base}/jp/colour.webp`,
    faded: `${base}/jp/faded.webp`,
    cover: `${base}/cover/jp.webp`,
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
};

export const countryArt = (iso: string): CountryArt | null => COUNTRIES[iso.toUpperCase()] ?? null;
export const flagOf = (iso: string) => `${base}/flags/${iso.toLowerCase()}.svg`;
export const playable = Object.entries(COUNTRIES).map(([iso, art]) => ({ iso, art }));
export const PACK_LINES = Object.fromEntries(PACKS.map((p) => [p.iso, p.line]));

/** Painted, but without questions yet: pages kept for them in the passport. */
export const COMING_SOON: { name: string; src: string }[] = [];
