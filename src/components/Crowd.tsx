import { useEffect, useState } from 'react';

import { countryArt, INKS, LEVELS } from '../lib/countries';
import { calm, useSeen } from '../lib/seen';

/** 400 travellers answer one question. The shares follow the real levels: 10%, 4%, 1.5% and 0.5%. Norway can't be played, so nothing is given away. */
const ANSWERS = [
  { city: 'Oslo', people: 343 },
  { city: 'Bergen', people: 36 },
  { city: 'Tromsø', people: 15 },
  { city: 'Ålesund', people: 5 },
  { city: 'Hammerfest', people: 1 },
];
const COLUMNS = 25;
const ALL = 400;
const TALL = 22;

/** Everyone's place in the crowd, mixed but always the same. 37 and 400 share no factor, so each place is used once. */
const CROWD = Array.from({ length: ALL }, (_, i) => {
  const place = (i * 37 + 226) % ALL;
  let left = ALL - 1 - i;
  const says = ANSWERS.length - 1 - [...ANSWERS].reverse().findIndex((a) => (left -= a.people) < 0);
  const [col, row] = [place % COLUMNS, Math.floor(place / COLUMNS)];
  return { place, says, x: col * 20 + 10 + (row % 2) * 6 - 3 + ((place * 7 + row * 3) % 5) - 2, y: row * TALL + 11 + ((place * 13 + row * 5) % 4) - 2 };
}).sort((a, b) => a.place - b.place);

/** Why a rare answer is worth more: tap an answer and see who else would give it. */
export function Crowd() {
  const [ref, seen] = useSeen<HTMLElement>();
  const [n, setN] = useState(() => (calm() ? 4 : 0));
  const [touched, setTouched] = useState(false);
  // on its own the crowd goes from the answer everybody gives to the one nobody does
  useEffect(() => {
    if (!seen || touched || n === 4) return;
    const t = setTimeout(() => setN(n + 1), n ? 800 : 1300);
    return () => clearTimeout(t);
  }, [seen, touched, n]);
  const { city, people } = ANSWERS[n];
  return (
    <section ref={ref} aria-labelledby="crowd" className="crowd" style={{ ['--ink' as string]: LEVELS[n].colour }}>
      <div className="crowd-in">
        <div className="crowd-words">
          <h2 id="crowd" className="font-serif text-[clamp(28px,7.8vw,44px)] leading-tight font-bold text-balance">
            Everyone roams differently
          </h2>
          <p className="mt-1.5 text-[17px] leading-[1.45] min-[860px]:text-[19px]">The answer everybody gives earns a little. The one hardly anybody thinks of earns the most.</p>
        </div>
        <p id="crowd-ask" className="crowd-q font-serif text-[clamp(20px,5.6vw,24px)] leading-tight font-bold">
          For example: name a city in Norway.
        </p>
        <svg viewBox={`-4 -6 ${COLUMNS * 20 + 8} ${(ALL / COLUMNS) * TALL + 8}`} aria-hidden="true" className="crowd-people">
          {CROWD.map((p) => (
            <path key={p.place} d={`M${p.x} ${p.y - 9}a4.2 4.2 0 1 1-.01 0ZM${p.x - 6} ${p.y + 11}v-4.5a6 6 0 0 1 12 0v4.5z`} className={p.says === n ? (people === 1 ? 'me alone' : 'me') : ''} />
          ))}
        </svg>
        <p aria-live={touched ? 'polite' : 'off'} className="crowd-say">
          <strong>{people === 1 ? 'Only 1' : people}</strong> of 400 travellers {people === 1 ? 'says' : 'say'} {city}.
        </p>
        <ul aria-labelledby="crowd-ask" className="crowd-list">
            {ANSWERS.map((a, i) => (
              <li key={a.city}>
                <button type="button" aria-pressed={i === n} onClick={() => {
                  setTouched(true);
                  setN(i);
                }} style={{ ['--ink' as string]: LEVELS[i].colour, ['--tile' as string]: INKS[i], ['--paper' as string]: `url(${countryArt('JP')!.stamps[i].paper})` }}>
                  <span className="flex min-w-0 flex-1 items-baseline justify-between gap-3">
                    <span className="text-[19px] leading-tight font-bold">{a.city}</span>
                    <span className="text-[16px] font-semibold text-(--ink)">{LEVELS[i].name}</span>
                  </span>
                  <span className="crowd-points perforated">
                    <span>
                      {(i + 1) * 10}
                      <span className="sr-only"> points</span>
                    </span>
                  </span>
                </button>
              </li>
            ))}
        </ul>
      </div>
    </section>
  );
}
