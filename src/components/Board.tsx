import { LEVELS, type CountryArt } from '../lib/countries';

type MapProps = { art: CountryArt; explored: number[]; current?: number; className?: string };

/** The country as old parchment. Every right answer brings one region into colour. */
export function CountryMap({ art, explored, current, className = '' }: MapProps) {
  return (
    <div className={`map-frame ${className}`} style={{ aspectRatio: `${art.width} / ${art.height}` }}>
      <div
        role="img"
        aria-label={`Map of ${art.name}. ${explored.length ? `Explored: ${explored.map((n) => art.regions[n - 1].name).join(', ')}` : 'Nothing explored yet'}.`}
        className="relative size-full overflow-hidden rounded-[2px]"
      >
        <img src={art.map} alt="" fetchPriority="high" className="absolute inset-0 size-full object-cover" />
        {art.regions.map((r, i) => (
          <img key={r.name} src={r.src} alt="" data-on={explored.includes(i + 1)} className="part absolute inset-0 size-full object-cover" />
        ))}
        <svg viewBox={`0 0 ${art.width} ${art.height}`} className="absolute inset-0 size-full" aria-hidden="true">
          <polyline points={art.regions.map((r) => r.at.join()).join(' ')} fill="none" stroke="#2c1d10" strokeWidth="6" strokeDasharray="3 15" strokeLinecap="round" />
          {art.regions.map(({ at: [x, y] }, i) => {
            const here = current === i + 1;
            const done = explored.includes(i + 1);
            return (
              <g key={i}>
                {here && <circle cx={x} cy={y} r="46" fill="var(--color-amber)" opacity="0.35" />}
                <circle cx={x} cy={y} r={here ? 30 : 25} fill="#fdf3dd" stroke="#2c1d10" strokeWidth="5" />
                <circle cx={x} cy={y} r={here ? 18 : 14} fill={here ? 'var(--color-amber)' : done ? 'var(--color-red)' : '#e2cfa6'} />
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

/** The five stamps of a country in a column: in colour when held, faded when not. */
export function StampColumn({ art, counts }: { art: CountryArt; counts: number[] }) {
  return (
    <ol className="flex h-full flex-col justify-between" aria-label={`Stamps of ${art.name}`}>
      {art.stamps.map((s, i) => (
        <li key={s.name} className="relative" style={{ height: 'calc((var(--h) - 20px) / 5)' }}>
          <img
            key={counts[i] > 0 ? 'on' : 'off'}
            src={s.small}
            alt={`${LEVELS[i].name}: ${s.name}, ${counts[i] ? `you have ${counts[i]}` : 'not earned'}`}
            className={`h-full w-auto ${counts[i] ? 'lands' : 'unearned'}`}
            style={{ aspectRatio: '168 / 339' }}
          />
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

/** Map and stamps side by side: explore the map, earn the stamps. */
export function Board({ art, explored, counts, current, height }: MapProps & { counts: number[]; height?: string }) {
  return (
    <div className="board-box" style={height ? { ['--map-h' as string]: height } : undefined}>
      <div className="board">
        <CountryMap art={art} explored={explored} current={current} className="h-full" />
        <StampColumn art={art} counts={counts} />
      </div>
    </div>
  );
}
