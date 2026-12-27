import { INKS, LEVELS, type CountryArt } from '../lib/countries';
import { Stars } from './Stars';
import { COLUMNS, ROWS, squaresOf } from '../lib/grid';

/** The country under a grid of faded squares. Every right answer opens four of them. */
type GridProps = {
  art: CountryArt;
  explored: number[];
  teaser?: number[];
  /** The question being asked: its four squares glow. */
  next?: number;
  /** The question just missed: its four squares rattle and stay shut. */
  missed?: number;
};
export function MapGrid({ art, explored, teaser = [], next, missed }: GridProps) {
  const open = new Set([...explored.flatMap(squaresOf), ...teaser]);
  const glowing = new Set(next ? squaresOf(next) : []);
  const shut = new Set(missed ? squaresOf(missed) : []);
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
          <span key={i} className="square" data-open={open.has(i)} data-next={glowing.has(i)} data-shut={shut.has(i)}>
            <span style={{ transitionDelay: `${(i % COLUMNS) * 120}ms`, animationDelay: `${(i % COLUMNS) * 90}ms` }}>
              <span className="face" style={{ backgroundImage: `url(${art.faded})`, backgroundPosition }} />
              <span className="face back" style={{ backgroundImage: `url(${art.colour})`, backgroundPosition }} />
            </span>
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
        <li key={i} data-slot={i + 1} className="relative">
          <div className="perforated aspect-square p-[9%]">
            {/* no picture and no name yet: a place can be the answer to a question */}
            <div role="img" aria-label={counts[i] ? undefined : `${LEVELS[i].name}, not earned`} aria-hidden={counts[i] > 0} className="unprinted size-full rounded-[3px]" style={{ ['--ink' as string]: INKS[i], ['--paper' as string]: `url(${s.paper})` }} />
          </div>
          {counts[i] > 0 && (
            <div className="perforated lands absolute inset-0 p-[9%]">
              <img src={s.scene} alt={`${LEVELS[i].name}: ${s.name}, you have ${counts[i]}`} className="size-full rounded-[3px]" />
            </div>
          )}
          <span className={`slot-stars ${counts[i] ? '' : 'empty'}`} style={{ ['--ink' as string]: INKS[i] }}>
            <Stars level={i + 1} />
          </span>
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
