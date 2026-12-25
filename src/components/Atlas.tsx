import { useEffect, useRef, useState, type CSSProperties } from 'react';

import { useSeen } from '../lib/seen';
import { CITIES, COUNTRIES_ON_MAP, spot } from '../lib/cities';

const CONTINENTS = [...new Set(CITIES.map((c) => c.continent))];
const LAND = `${import.meta.env.BASE_URL}art/land.svg`;

/** The world, with a light on every city. Pick one on the map, or swipe through the cards. */
export function Atlas() {
  const [n, setN] = useState(0);
  const [map, lit] = useSeen<HTMLDivElement>();
  const rail = useRef<HTMLUListElement>(null);
  const settle = useRef(0);
  const city = CITIES[n];
  const at = spot(city);

  // bring the card of the chosen city into view, without moving the page
  function pick(i: number) {
    setN(i);
    const card = rail.current?.children[i] as HTMLElement | undefined;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (card) rail.current!.scrollTo({ left: card.offsetLeft - rail.current!.offsetLeft - 20, behavior: calm ? 'auto' : 'smooth' });
  }

  // swiping the cards moves the light on the map once the cards stop
  function onScroll() {
    clearTimeout(settle.current);
    settle.current = window.setTimeout(() => {
      const r = rail.current;
      if (!r || r.scrollLeft + r.clientWidth >= r.scrollWidth - 4) return;
      const cards = [...r.children] as HTMLElement[];
      const near = cards.findIndex((c) => c.offsetLeft - r.offsetLeft + c.offsetWidth / 2 > r.scrollLeft);
      const seen = cards[n];
      const shown = seen.offsetLeft - r.offsetLeft;
      if (near >= 0 && (shown + seen.offsetWidth / 2 < r.scrollLeft || shown + seen.offsetWidth / 2 > r.scrollLeft + r.clientWidth)) setN(near);
    }, 140);
  }
  useEffect(() => () => clearTimeout(settle.current), []);

  return (
    <section aria-labelledby="atlas" className="atlas">
      <div className="atlas-head">
        <h2 id="atlas" className="font-serif text-[clamp(29px,8vw,50px)] leading-[1.08] font-bold text-balance">
          Where would you go first?
        </h2>
        <p className="mt-2 text-[17px] leading-snug min-[860px]:text-[19px]">
          {CITIES.length} cities in {COUNTRIES_ON_MAP} countries, and one thing to know about each.
        </p>
      </div>
      <div ref={map} className={`atlas-map ${lit ? 'lit' : ''}`} style={{ ['--x' as string]: at.x / 1000, ['--y' as string]: at.y / 436 } as CSSProperties}>
        <div className="atlas-world">
          <img src={LAND} alt="" loading="lazy" />
          {CITIES.map((c, i) => {
            const p = spot(c);
            return <button key={c.name} type="button" tabIndex={-1} aria-hidden="true" onClick={() => pick(i)} className={i === n ? 'pin on' : 'pin'} style={{ left: `${p.x / 10}%`, top: `${(p.y / 436) * 100}%`, transitionDelay: `${Math.round(p.x * 1.1)}ms` }} />;
          })}
          <span aria-hidden="true" className="pin-name" style={{ left: `${at.x / 10}%`, top: `${(at.y / 436) * 100}%` }}>
            {city.name}
          </span>
        </div>
      </div>
      <div className="atlas-chips" role="group" aria-label="Continents">
        {CONTINENTS.map((k) => (
          <button key={k} type="button" aria-pressed={city.continent === k} onClick={() => pick(CITIES.findIndex((c) => c.continent === k))}>
            {k}
          </button>
        ))}
      </div>
      <ul ref={rail} onScroll={onScroll} className="atlas-rail" aria-label="Cities">
        {CITIES.map((c, i) => (
          <li key={c.name}>
            <button type="button" aria-pressed={i === n} onClick={() => pick(i)} className="city">
              <span className="font-serif text-[27px] leading-none font-bold">{c.name}</span>
              <span className="mt-1 text-[15px] font-semibold text-teal">{c.country}</span>
              <span className="mt-3 text-[17px] leading-[1.4]">{c.line}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
