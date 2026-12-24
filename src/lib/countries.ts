/** The five stamp levels. The rarer the answer, the rarer the stamp: 10 points per level. */
export const LEVELS = [
  { name: 'Common', colour: 'var(--color-common)' },
  { name: 'Uncommon', colour: 'var(--color-uncommon)' },
  { name: 'Rare', colour: 'var(--color-rare)' },
  { name: 'Epic', colour: 'var(--color-epic)' },
  { name: 'Legendary', colour: 'var(--color-legendary)' },
];

/** A playable country: a parchment map that gains colour region by region, and five stamps. */
export type CountryArt = {
  name: string;
  width: number;
  height: number;
  map: string;
  /** One region per question, with where its marker stands on the map. */
  regions: { name: string; src: string; at: [number, number] }[];
  /** Common to Legendary. */
  stamps: { name: string; src: string; small: string }[];
};

const base = `${import.meta.env.BASE_URL}art`;

const COUNTRIES: Record<string, CountryArt> = {
  JP: {
    name: 'Japan',
    width: 906,
    height: 1100,
    map: `${base}/jp/map.webp`,
    regions: (
      [
        ['Kyushu', [125, 850]],
        ['Kansai', [330, 660]],
        ['Kanto', [585, 600]],
        ['Tohoku', [640, 410]],
        ['Hokkaido', [750, 150]],
      ] as [string, [number, number]][]
    ).map(([name, at], i) => ({ name, at, src: `${base}/jp/map-${i + 1}.webp` })),
    stamps: ['Mount Fuji', 'Tokyo Tower', 'Fushimi Inari', 'Shirakawa-go', 'Yakushima'].map((name, i) => ({
      name,
      src: `${base}/jp/stamp-${i + 1}.webp`,
      small: `${base}/jp/stamp-${i + 1}-small.webp`,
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
