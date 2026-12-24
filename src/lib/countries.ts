/** The five stamp levels. The rarer the answer, the rarer the stamp: 10 points per level. */
export const LEVELS = [
  { name: 'Common', colour: 'var(--color-common)' },
  { name: 'Uncommon', colour: 'var(--color-uncommon)' },
  { name: 'Rare', colour: 'var(--color-rare)' },
  { name: 'Epic', colour: 'var(--color-epic)' },
  { name: 'Legendary', colour: 'var(--color-legendary)' },
];

/** A playable country: one picture under faded squares, and five stamps. */
export type CountryArt = {
  name: string;
  width: number;
  height: number;
  /** The full picture, and the same picture faded for squares still closed. */
  colour: string;
  faded: string;
  /** Squares left open on Home before playing, to show what is underneath. */
  teaser: number[];
  /** Common to Legendary. `scene` is the square picture for the row under the map. */
  stamps: { name: string; src: string; small: string; scene: string }[];
};

const base = `${import.meta.env.BASE_URL}art`;

const COUNTRIES: Record<string, CountryArt> = {
  JP: {
    name: 'Japan',
    width: 1080,
    height: 1267,
    colour: `${base}/jp/colour.webp`,
    faded: `${base}/jp/faded.webp`,
    teaser: [10, 13],
    stamps: ['Mount Fuji', 'Tokyo Tower', 'Fushimi Inari', 'Shirakawa-go', 'Yakushima'].map((name, i) => ({
      name,
      src: `${base}/jp/stamp-${i + 1}.webp`,
      small: `${base}/jp/stamp-${i + 1}-small.webp`,
      scene: `${base}/jp/scene-${i + 1}.webp`,
    })),
  },
};

export const countryArt = (iso: string): CountryArt | null => COUNTRIES[iso.toUpperCase()] ?? null;
export const playable = Object.entries(COUNTRIES).map(([iso, art]) => ({ iso, art }));

/** Painted, but without questions yet: shown faded in the passport. */
export const COMING_SOON = [
  ['Italy', 'it'],
  ['India', 'in'],
  ['Brazil', 'br'],
  ['Egypt', 'eg'],
  ['Mexico', 'mx'],
].map(([name, file]) => ({ name, src: `${base}/soon/${file}.webp` }));

/** The three shown on Home. */
export const NEXT_UP = [
  ['Egypt', 'eg'],
  ['Italy', 'it'],
  ['Peru', 'pe'],
].map(([name, file]) => ({ name, src: `${base}/soon/${file}-wide.webp` }));
