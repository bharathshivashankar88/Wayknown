import { useEffect, useMemo, useState } from 'react';

import { COLS, PIECES, ROWS, type MapArt } from '../lib/maps';

type Props = {
  art: MapArt;
  country: string;
  /** Pieces of the map to show open, 0 to 24. */
  open: number;
  /** Pieces open at first, before moving to `open`. */
  from?: number;
  className?: string;
};

/**
 * The country's map, closed under its cover. Pieces fold open one after another
 * until `open` of them show the map beneath.
 */
export function UnfoldMap({ art, country, open, from = 0, className = '' }: Props) {
  const [shown, setShown] = useState(from);

  // Open (or close) one piece at a time, so several at once ripple across the map
  useEffect(() => {
    if (shown === open) return;
    const t = setTimeout(() => setShown((n) => n + Math.sign(open - n)), shown > open ? 32 : shown === 0 ? 250 : 120);
    return () => clearTimeout(t);
  }, [shown, open]);

  const place = useMemo(() => {
    const p = new Array<number>(PIECES);
    art.order.forEach((piece, i) => (p[piece] = i));
    return p;
  }, [art.order]);

  const { left, top, width, height } = art.picture;
  return (
    <div
      role="img"
      aria-label={`Map of ${country}, ${open} of ${PIECES} pieces open`}
      className={`relative ${className}`}
      style={{ aspectRatio: `${art.width} / ${art.height}` }}
    >
      <img src={art.map} alt="" fetchPriority="high" className="absolute inset-0 size-full rounded-[3px] drop-shadow-[0_14px_18px_rgba(23,46,60,0.32)]" />
      <div
        className="absolute grid"
        style={{
          left: `${left}%`,
          top: `${top}%`,
          width: `${width}%`,
          height: `${height}%`,
          gridTemplateColumns: `repeat(${COLS}, 1fr)`,
          gridTemplateRows: `repeat(${ROWS}, 1fr)`,
        }}
      >
        {place.map((turn, i) => {
          const col = i % COLS;
          const row = Math.floor(i / COLS);
          return (
            <div key={i} className="map-piece" data-open={turn < shown}>
              <div
                className="map-cover"
                style={{
                  backgroundImage: `url(${art.cover})`,
                  backgroundSize: `${COLS * 100}% ${ROWS * 100}%`,
                  backgroundPosition: `${(col / (COLS - 1)) * 100}% ${(row / (ROWS - 1)) * 100}%`,
                  transformOrigin: col < COLS / 2 ? 'left center' : 'right center',
                  ['--turn' as string]: col < COLS / 2 ? '-165deg' : '165deg',
                }}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
