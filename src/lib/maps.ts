import type { Find } from './game';

/**
 * A country's map stamp. It starts closed under a cover and opens piece by piece
 * as the player answers. Two images per country: the open map and its cover.
 */
export type MapArt = {
  map: string;
  cover: string;
  /** Size of the map image, for its aspect ratio. */
  width: number;
  height: number;
  /** The picture inside the stamp's frame, in % of the image. */
  picture: { left: number; top: number; width: number; height: number };
  /** Order the pieces open in (row by row, 0 is top left): the famous first, the best last. */
  order: number[];
};

export const COLS = 4;
export const ROWS = 6;
export const PIECES = COLS * ROWS;

/** An answer this rare (share of players who give it) opens two pieces. */
export const RARE_SHARE = 0.05;

const base = `${import.meta.env.BASE_URL}scenes`;

const MAPS: Record<string, MapArt> = {
  JP: {
    map: `${base}/jp/map.webp`,
    cover: `${base}/jp/cover.webp`,
    width: 900,
    height: 1338,
    picture: { left: 3.96, top: 3.14, width: 92.29, height: 94.07 },
    // Tokyo and Fuji, the torii, Kyoto, the snowy north… and the rising sun last
    order: [10, 15, 9, 3, 12, 19, 13, 20, 2, 23, 6, 16, 11, 21, 18, 14, 7, 17, 8, 22, 4, 5, 1, 0],
  },
};

export const mapFor = (iso: string): MapArt | null => MAPS[iso.toUpperCase()] ?? null;

export const isRare = (f: Pick<Find, 'share'>) => Number(f.share) <= RARE_SHARE;

/** Every right answer opens one piece of the map; a rare one opens two. */
export const piecesOpen = (finds: Pick<Find, 'share'>[]) =>
  Math.min(PIECES, finds.reduce((n, f) => n + (isRare(f) ? 2 : 1), 0));
