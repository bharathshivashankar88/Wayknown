import { LEVELS, type CountryArt } from '../lib/countries';
import { COLUMNS, ROWS, squaresOf } from '../lib/grid';

/** The country under a grid of faded squares. Every right answer opens four of them. */
export function MapGrid({ art, explored, teaser = [] }: { art: CountryArt; explored: number[]; teaser?: number[] }) {
  const open = new Set([...explored.flatMap(squaresOf), ...teaser]);
  return (
    <div
      role="img"
      aria-label={`Map of ${art.name}, ${explored.length * COLUMNS} of ${COLUMNS * ROWS} squares open`}
      className="map-grid"
      style={{ aspectRatio: `${art.width} / ${art.height}` }}
    >
      {Array.from({ length: COLUMNS * ROWS }, (_, i) => {
        const backgroundPosition = `${((i % COLUMNS) * 100) / (COLUMNS - 1)}% ${(Math.floor(i / COLUMNS) * 100) / (ROWS - 1)}%`;
        return (
          <span key={i} className="square" data-open={open.has(i)} style={{ backgroundImage: `url(${art.faded})`, backgroundPosition }}>
            <span style={{ backgroundImage: `url(${art.colour})`, backgroundPosition, transitionDelay: `${(i % COLUMNS) * 110}ms` }} />
          </span>
        );
      })}
    </div>
  );
}

/** The five stamps of a country in a row: in colour once earned. */
export function StampRow({ art, counts }: { art: CountryArt; counts: number[] }) {
  return (
    <ol className="stamp-row" aria-label={`Stamps of ${art.name}`}>
      {art.stamps.map((s, i) => (
        <li key={s.name} className="relative">
          <div key={counts[i] > 0 ? 'on' : 'off'} className={`perforated aspect-square p-[9%] ${counts[i] ? 'lands' : 'pale'}`}>
            <img src={s.scene} alt={`${LEVELS[i].name}: ${s.name}, ${counts[i] ? `you have ${counts[i]}` : 'not earned'}`} className="size-full rounded-[3px]" />
          </div>
          <Count n={counts[i]} />
        </li>
      ))}
    </ol>
  );
}

export const Count = ({ n }: { n: number }) =>
  n > 1 ? (
    <span aria-hidden="true" className="absolute -right-1.5 -bottom-1 grid h-5 min-w-5 place-items-center rounded-full bg-navy px-1 text-[12px] font-bold text-page">
      ×{n}
    </span>
  ) : null;
