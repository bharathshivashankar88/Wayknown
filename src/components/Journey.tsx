import type { Stats } from '../lib/api';
import { countryArt, LEVELS } from '../lib/countries';
import { TITLES } from '../lib/identity';

/** A heading with a fine rule running on from it */
export const Section = ({ title, id, children }: { title: string; id: string; children: React.ReactNode }) => (
  <section aria-labelledby={id} className="mt-6">
    <h2 id={id} className="section-title">
      {title}
    </h2>
    {children}
  </section>
);

/** The rarest stamps held, one from each country first */
export const rarest = (s: Stats, n = 3) =>
  s.collection
    .flatMap(({ country_iso, levels }) => [...levels].sort((a, b) => b - a).map((level, i) => ({ country_iso, level, i })))
    .filter((x) => countryArt(x.country_iso))
    .sort((a, b) => a.i - b.i || b.level - a.level)
    .slice(0, n);

export const Featured = ({ stats }: { stats: Stats }) => (
  <ul className="featured">
    {rarest(stats).map(({ country_iso, level }) => {
      const art = countryArt(country_iso)!;
      return (
        <li key={`${country_iso}${level}`}>
          <img src={art.stamps[level - 1].small} alt="" />
          <span style={{ color: LEVELS[level - 1].colour }}>
            {LEVELS[level - 1].name}
            <span className="sr-only"> stamp of {art.name}</span>
          </span>
        </li>
      );
    })}
  </ul>
);

/** Every stamp of every country, in rows; an empty place where one is missing */
export const Collection = ({ stats }: { stats: Stats }) => (
  <ul className="mt-2 grid gap-3">
    {stats.collection.map(({ country_iso, levels }) => {
      const art = countryArt(country_iso);
      return (
        art && (
          <li key={country_iso} className="flex items-center gap-3">
            <span className="w-[74px] font-serif text-[18px] font-bold">{art.name}</span>
            <span className="grid flex-1 grid-cols-5 gap-1.5" role="img" aria-label={levels.map((l) => LEVELS[l - 1].name).join(', ')}>
              {art.stamps.map((s, i) => (levels.includes(i + 1) ? <img key={i} src={s.scene} alt="" className="aspect-square w-full rounded-sm border-2 border-stamp shadow-sm" /> : <span key={i} className="aspect-square rounded-sm border-[1.5px] border-dashed border-navy/30" />))}
            </span>
          </li>
        )
      );
    })}
  </ul>
);

/** Titles are earned once and kept. */
export const Titles = ({ stats }: { stats: Stats }) => (
  <ul className="titles">
    {TITLES.map((t) => {
      const have = Math.min(t.have(stats), t.need);
      const done = have >= t.need;
      return (
        <li key={t.name} className={done ? 'done' : ''}>
          <svg viewBox="0 0 40 40" aria-hidden="true">
            <circle cx="20" cy="20" r="17" className="track" />
            <circle cx="20" cy="20" r="17" className="run" pathLength="100" strokeDasharray={`${(100 * have) / t.need} 100`} transform="rotate(-90 20 20)" />
            <path d="M20 8l2.600 9.400L32 20l-9.400 2.600L20 32l-2.600-9.400L8 20l9.400-2.600z" className="rose" />
          </svg>
          <span className="min-w-0 flex-1">
            <span className="block font-serif text-[18px] leading-tight font-bold">{t.name}</span>
            <span className="block text-[15px] leading-snug text-navy-soft">{t.how}</span>
          </span>
          <span className="text-[15px] font-bold whitespace-nowrap">{done ? 'Earned' : `${have} of ${t.need}`}</span>
        </li>
      );
    })}
  </ul>
);
