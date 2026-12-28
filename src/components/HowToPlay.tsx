import { useEffect, useState } from 'react';

import { countryArt, LEVELS, type CountryArt } from '../lib/countries';
import { useSeen } from '../lib/seen';
import { MapGrid } from './Board';
import { Stars } from './Stars';

const home = `${import.meta.env.BASE_URL}art/home`;

/** Norway can't be played, so nothing is given away. */
const EXAMPLE = [
  { city: 'Oslo', level: 0 },
  { city: 'Bergen', level: 1 },
  { city: 'Hammerfest', level: 4 },
];

/** A section title in the hand of an old travel poster, with one stroke of red under it. */
export const Title = ({ id, children }: { id: string; children: string }) => (
  <div>
    <h2 id={id} className="font-serif text-[clamp(23px,6.9vw,42px)] leading-[1.12] font-bold text-balance italic">
      {children}
    </h2>
    <img src={`${home}/brush.webp`} alt="" className="-ml-1 h-auto w-[clamp(84px,24vw,130px)]" />
  </div>
);

/** The whole game in three pictures and one example. */
export function HowToPlay({ art }: { art: CountryArt }) {
  const [type, typing] = useSeen<HTMLLIElement>();
  const [map, waking] = useSeen<HTMLLIElement>();
  const [fan, dealt] = useSeen<HTMLLIElement>();
  return (
    <div className="how">
      <section aria-labelledby="how">
        <Title id="how">How Rare Finds works.</Title>
        <ol className="how-steps">
          <li ref={type}>
            <div className="how-pic">
              <img src={`${home}/blossom.webp`} alt="" className="how-blossom" />
              <div className="ticket how-card">
                <p className="font-serif text-[clamp(16px,4.6vw,20px)] leading-tight font-semibold italic">Name a city in Norway.</p>
                <Typed word="Bergen" go={typing} />
              </div>
            </div>
            <div>
              <h3>Answer 5 questions</h3>
              <p>Two tries each. Rare stamps need a quick answer: 20 seconds.</p>
            </div>
          </li>
          <li ref={map}>
            <div className="how-pic waking">
              <MapGrid art={art} explored={waking ? [2, 4] : []} />
            </div>
            <div>
              <h3>Reveal the map</h3>
              <p>Every correct answer brings colour.</p>
            </div>
          </li>
          <li ref={fan}>
            <div className={`how-pic fan ${dealt ? 'dealt' : ''}`}>
              {[0, 4].map((i) => (
                <img key={i} src={art.stamps[i].small} alt="" className="how-stamp" />
              ))}
            </div>
            <div>
              <h3>Collect your stamps</h3>
              <p>From Common to Legendary.</p>
            </div>
          </li>
        </ol>
      </section>
      <section aria-labelledby="rare">
        <Title id="rare">Think beyond the obvious.</Title>
        <div className="ticket rare">
          <table>
            <caption>Name a city in Norway.</caption>
            <thead className="sr-only">
              <tr>
                <th>Answer</th>
                <th>Stamp</th>
                <th>Points</th>
              </tr>
            </thead>
            <tbody>
              {EXAMPLE.map(({ city, level }) => (
                <tr key={city}>
                  <th scope="row">{city}</th>
                  <td>
                    <span className="chip perforated" style={{ ['--tile' as string]: LEVELS[level].colour, ['--paper' as string]: `url(${countryArt('JP')!.stamps[level].paper})` }}>
                      {LEVELS[level].name}
                      <Stars level={level + 1} />
                    </span>
                  </td>
                  <td>{(level + 1) * 10}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-center font-serif text-[18px] italic">Rarer answers earn more points, and Rare Finds counts double in your saved points.</p>
        <p className="text-center">
          <a href="#/today" className="poster-link">
            Try today’s country
          </a>
        </p>
      </section>
    </div>
  );
}

/** An answer being typed, letter by letter, once it is on screen. */
function Typed({ word, go }: { word: string; go: boolean }) {
  const [n, setN] = useState(() => (go ? word.length : 0));
  useEffect(() => {
    if (!go || n >= word.length) return;
    const t = setTimeout(() => setN(n + 1), n ? 130 : 450);
    return () => clearTimeout(t);
  }, [go, n, word]);
  return (
    <p className="how-typed">
      <span className="sr-only">{word}</span>
      <span aria-hidden="true">{word.slice(0, n)}</span>
      <span aria-hidden="true" className="caret" />
    </p>
  );
}
