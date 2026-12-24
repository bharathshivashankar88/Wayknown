/**
 * Playable countries. Each has a blank stamp, one colour layer per question,
 * a small stamp per question (in colour and as an outline) and a route.
 */
export type CountryArt = {
  name: string;
  /** Size the art was drawn at; the route uses the same units. */
  width: number;
  height: number;
  blank: string;
  parts: string[];
  minis: { name: string; on: string; off: string }[];
  /** Stops on the route: the start, then one per question. */
  route: [number, number][];
};

const base = `${import.meta.env.BASE_URL}art`;
const five = <T,>(f: (n: number) => T) => [1, 2, 3, 4, 5].map(f);

const COUNTRIES: Record<string, CountryArt> = {
  JP: {
    name: 'Japan',
    width: 516,
    height: 492,
    blank: `${base}/jp/blank.webp`,
    parts: five((n) => `${base}/jp/part-${n}.webp`),
    minis: ['Cherry blossom', 'Mount Fuji', 'Pagoda', 'Tokyo Tower', 'Torii gate'].map((name, i) => ({
      name,
      on: `${base}/jp/mini-${i + 1}.webp`,
      off: `${base}/jp/mini-${i + 1}-off.webp`,
    })),
    route: [[124, 332], [201, 300], [274, 290], [337, 251], [370, 196], [392, 144]],
  },
};

export const countryArt = (iso: string): CountryArt | null => COUNTRIES[iso.toUpperCase()] ?? null;

/** Painted, but without questions yet: shown faded in the passport. */
export const COMING_SOON = [
  ['Italy', 'it'],
  ['India', 'in'],
  ['Brazil', 'br'],
  ['Egypt', 'eg'],
  ['Mexico', 'mx'],
].map(([name, file]) => ({ name, src: `${base}/soon/${file}.webp` }));

export const STOP_COLOURS = ['#1097ab', '#1097ab', '#f5b324', '#df3a1c', '#f0642a', '#3c9a4b'];
