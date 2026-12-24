import { STOP_COLOURS, type CountryArt } from '../lib/countries';

type Props = {
  art: CountryArt;
  /** Rounds answered correctly: their part of the picture is in colour. */
  parts: number[];
  /** Before a game starts the route is empty. */
  started?: boolean;
  /** Ring the stop the player is standing on. */
  here?: boolean;
  className?: string;
};

/** The country's stamp. It starts as an engraving and takes on colour, one part per right answer. */
export function Stamp({ art, parts, started = true, here = false, className = '' }: Props) {
  const reached = started ? parts.length : -1;
  return (
    <div
      role="img"
      aria-label={`Stamp of ${art.name}, ${parts.length} of ${art.parts.length} parts in colour`}
      className={`relative ${className}`}
      style={{ aspectRatio: `${art.width} / ${art.height}` }}
    >
      <img src={art.blank} alt="" fetchPriority="high" className="absolute inset-0 size-full drop-shadow-[0_3px_4px_rgba(70,45,10,0.28)]" />
      {art.parts.map((src, i) => (
        <img key={src} src={src} alt="" data-on={parts.includes(i + 1)} className="part absolute inset-0 size-full" />
      ))}
      <svg viewBox={`0 0 ${art.width} ${art.height}`} className="absolute inset-0 size-full" aria-hidden="true">
        {art.route.map(([x, y], i) => {
          const on = i <= reached;
          const now = here && i === reached;
          return (
            <g key={i}>
              {now && <circle cx={x} cy={y} r="16" fill="var(--color-amber)" opacity="0.35" />}
              <circle cx={x} cy={y} r="13.5" fill="#fdf3dd" />
              <circle cx={x} cy={y} r="8.5" fill={on ? (now ? 'var(--color-amber)' : STOP_COLOURS[i]) : '#fffaf0'} stroke="#3a2a1a" strokeWidth="2.6" className="transition-[fill] duration-500" />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/** The five small stamps: in colour when earned, amber where the player is now. */
export function Minis({ art, parts, current }: { art: CountryArt; parts: number[]; current?: number }) {
  return (
    <ol className="flex flex-1 gap-[2.2%]" aria-label="Destinations">
      {art.minis.map((m, i) => {
        const n = i + 1;
        const on = parts.includes(n);
        return (
          <li key={m.name} className="min-w-0 flex-1 drop-shadow-[0_1.5px_1.5px_rgba(70,45,10,0.3)]">
            <div className={`mini ${on ? 'pop' : ''}`} style={current === n ? { ['--frame' as string]: 'var(--color-amber)' } : undefined}>
              <img src={on ? m.on : m.off} alt={`${m.name}${on ? ', unlocked' : current === n ? ', now' : ''}`} className="block aspect-[260/268] w-full border border-navy/70" />
            </div>
          </li>
        );
      })}
    </ol>
  );
}
