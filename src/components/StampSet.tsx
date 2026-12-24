import type { MapArt } from '../lib/maps';
import { STAGES } from '../lib/stages';

/** All six stamps of a country. The one earned today is in colour; the rest wait in shadow. */
export function StampSet({ art, country, earned }: { art: MapArt; country: string; earned: number | null }) {
  return (
    <section aria-labelledby="set-title">
      <h2 id="set-title" className="display text-[26px] leading-tight text-ink">
        Six stamps of {country}
      </h2>
      <p className="mt-1 text-[15px] text-ink-soft">The more you open, the better the stamp. One to earn each day.</p>
      <ol className="mt-4 grid grid-cols-3 gap-x-3 gap-y-5">
        {STAGES.map((s, i) => (
          <li key={s.name} className="text-center">
            <img
              src={art.stamps[i].small}
              alt={i === earned ? `${art.stamps[i].name}, earned today` : `${art.stamps[i].name}, not earned today`}
              loading="lazy"
              className={`mx-auto w-full max-w-[120px] ${i === earned ? 'drop-shadow-[0_8px_10px_rgba(23,46,60,0.35)]' : 'stamp-shadow'}`}
              style={{ aspectRatio: '720 / 760' }}
            />
            <p className="mt-2 text-[15px] font-semibold text-ink">{s.name}</p>
            <p className="text-[13px] text-ink-soft">
              {i === STAGES.length - 1 ? 'All 24 pieces' : `${s.pieces} to ${STAGES[i + 1].pieces - 1} pieces`}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}
