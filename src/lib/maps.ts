import type { Find } from './game';

/** A stamp the player can earn. `src` is large, `small` is for rows of stamps. */
export type StampArt = { name: string; src: string; small: string };

/**
 * A country's art: the map that opens as the player answers, its cover,
 * and the six stamps they can earn, one per level.
 */
export type MapArt = {
  map: string;
  cover: string;
  /** Size of the map image, for its aspect ratio. */
  width: number;
  height: number;
  /** The picture inside the map's gold frame, in % of the image. */
  picture: { left: number; top: number; width: number; height: number };
  /** Order the pieces open in (row by row, 0 is top left): the famous first, the best last. */
  order: number[];
  /** Newcomer to Wayfinder. */
  stamps: StampArt[];
};

export const COLS = 4;
export const ROWS = 6;
export const PIECES = COLS * ROWS;

/** An answer this rare (share of players who give it) opens two pieces. */
const RARE_SHARE = 0.05;

const base = `${import.meta.env.BASE_URL}scenes`;
const stamp = (iso: string, file: string, name: string): StampArt => ({
  name,
  src: `${base}/${iso}/stamps/${file}.webp`,
  small: `${base}/${iso}/stamps/${file}-small.webp`,
});

const MAPS: Record<string, MapArt> = {
  JP: {
    map: `${base}/jp/map.webp`,
    cover: `${base}/jp/cover.webp`,
    width: 900,
    height: 1357,
    picture: { left: 0.86, top: 0.64, width: 98.27, height: 98.78 },
    // Tokyo and Fuji, the torii, Kyoto, the snowy north… and the rising sun last
    order: [10, 15, 9, 3, 12, 19, 13, 20, 2, 23, 6, 16, 11, 21, 18, 14, 7, 17, 8, 22, 4, 5, 1, 0],
    stamps: [
      stamp('jp', 'sepia', 'Old Route'),
      stamp('jp', 'green', 'Great Wave'),
      stamp('jp', 'blue', 'Blue Moon'),
      stamp('jp', 'red', 'Red Cranes'),
      stamp('jp', 'colour', 'Full Bloom'),
      stamp('jp', 'gold', 'Rising Sun'),
    ],
  },
};

export const mapFor = (iso: string): MapArt | null => MAPS[iso.toUpperCase()] ?? null;

export const isRare = (f: Pick<Find, 'share'>) => Number(f.share) <= RARE_SHARE;

/** Every right answer opens one piece of the map; a rare one opens two. The server counts the same way. */
export const piecesOpen = (finds: Pick<Find, 'share'>[]) =>
  Math.min(PIECES, finds.reduce((n, f) => n + (isRare(f) ? 2 : 1), 0));
