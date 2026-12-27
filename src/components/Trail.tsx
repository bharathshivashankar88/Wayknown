import { useState } from 'react';

import type { Trail as Walk } from '../lib/api';
import { countryArt } from '../lib/countries';

/** The last seven days as stops on a route. A missed day is a rest day, so nobody plays out of fear. */
export function Trail({ walk }: { walk: Walk }) {
  const [now] = useState(() => Date.now() + 5.5 * 3_600_000); // the game's day follows India
  const letter = (back: number) => new Date(now - back * 86_400_000).toLocaleDateString('en-GB', { weekday: 'narrow', timeZone: 'UTC' });
  const today = walk.week.at(-1);
  return (
    <section aria-label="Your trail" className="trail">
      <p className="font-serif text-[21px] leading-tight font-bold">{walk.days ? `${walk.days} ${walk.days === 1 ? 'day' : 'days'} on the trail` : 'Start your trail today'}</p>
      <ol className="trail-days">
        {walk.week.map((played, i) => (
          <li key={i} className={`${played ? 'played' : ''} ${i === 6 ? 'now' : ''}`}>
            <span className="sr-only">{`${i === 6 ? 'Today' : `${6 - i} days ago`}: ${played ? 'played' : i === 6 ? 'not played yet' : 'rested'}`}</span>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              {played && <path d="M7.500 12.500l3 3 6-7" />}
            </svg>
            <span aria-hidden="true">{letter(6 - i)}</span>
          </li>
        ))}
      </ol>
      <p className="text-[15px] text-navy-soft">{walk.days > 0 && !today ? 'Play today to add another stop.' : 'Miss a day and your trail waits. Miss two and a new one begins.'}</p>
    </section>
  );
}

/** What waits tomorrow */
export function Tomorrow({ walk }: { walk: Walk }) {
  const t = walk.tomorrow;
  const art = t && countryArt(t.country_iso);
  if (!art) return null;
  return (
    <section aria-label="Tomorrow" className="tomorrow">
      <img src={art.cover} alt="" />
      <p>
        <span className="block text-[15px] text-navy-soft">Tomorrow</span>
        <span className="block font-serif text-[24px] leading-tight font-bold">{t.country}</span>
        {t.theme && <span className="block font-serif text-[17px] italic">{t.theme}</span>}
      </p>
    </section>
  );
}
