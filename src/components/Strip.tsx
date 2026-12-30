import { useEffect, useRef } from 'react';

import { countryArt } from '../lib/countries';
import { calm } from '../lib/seen';
import { EASTWARD } from './Globe';

/** Every country that can be played, as a row of stamps to swipe through, in the order the globe turns. The one in the middle is the one in front on the globe. */
export function Strip({ today, at, done, onPick }: { today: string; at: string; done: Set<string>; onPick: (iso: string) => void }) {
  const row = useRef<HTMLUListElement>(null);
  const swiped = useRef(false); // moved by the player, not by the page
  const settled = useRef(false);
  const wait = useRef(0);
  // today's country starts in the middle of the row, with as much to find on either side
  const from = EASTWARD.indexOf(today) - Math.floor(EASTWARD.length / 2) + EASTWARD.length;
  const list = EASTWARD.map((_, i) => EASTWARD[(from + i) % EASTWARD.length]);

  const middle = () => {
    const box = row.current!;
    const centre = box.scrollLeft + box.clientWidth / 2;
    const off = (e: Element) => Math.abs((e as HTMLElement).offsetLeft + (e as HTMLElement).offsetWidth / 2 - centre);
    return [...box.children].reduce((a, b) => (off(b) < off(a) ? b : a)) as HTMLElement;
  };

  useEffect(() => {
    const box = row.current!;
    if (swiped.current && middle().dataset.iso === at) return;
    swiped.current = false;
    const li = box.querySelector<HTMLElement>(`[data-iso="${at}"]`);
    if (li) box.scrollTo({ left: li.offsetLeft + li.offsetWidth / 2 - box.clientWidth / 2, behavior: settled.current && !calm() ? 'smooth' : 'instant' });
    settled.current = true;
  }, [at]);

  const mine = () => (swiped.current = true);
  const scrolled = () => {
    if (!swiped.current) return;
    clearTimeout(wait.current);
    wait.current = window.setTimeout(() => {
      const iso = row.current && middle().dataset.iso;
      if (swiped.current && iso && iso !== at) onPick(iso);
    }, 90);
  };
  useEffect(() => () => clearTimeout(wait.current), []);
  const go = (by: number) => {
    swiped.current = false;
    onPick(list[(list.indexOf(at) + by + list.length) % list.length]);
  };

  return (
    <section aria-label="Countries to play" className="strip">
      <div className="strip-top">
        <p>{EASTWARD.length} countries to play</p>
        <a href="#/countries">See all</a>
      </div>
      <ul ref={row} onScroll={scrolled} onPointerDown={mine} onTouchStart={mine} onWheel={(e) => {
          mine();
          if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) row.current!.scrollLeft += e.deltaY; // an ordinary mouse wheel moves the row too
        }}>
        {list.map((iso) => (
          <li key={iso} data-iso={iso}>
            <button
              type="button"
              aria-pressed={at === iso}
              aria-label={`${countryArt(iso)!.name}${iso === today ? ', today’s country' : ''}${done.has(iso) ? ', explored' : ''}`}
              onClick={() => {
                swiped.current = false;
                onPick(iso);
              }}
            >
              <img src={countryArt(iso)!.thumb} alt="" width="360" height="321" loading="lazy" draggable={false} />
              <span>{iso === 'AE' ? 'UAE' : countryArt(iso)!.name}</span>
              {iso === today && <em>Today</em>}
              {done.has(iso) && (
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <circle cx="10" cy="10" r="9" />
                  <path d="M5.800 10.300l3 3 5.400-6.200" />
                </svg>
              )}
            </button>
          </li>
        ))}
      </ul>
      {[-1, 1].map((by) => (
        <button key={by} type="button" aria-label={by < 0 ? 'Country to the west' : 'Country to the east'} onClick={() => go(by)} className={`strip-go ${by < 0 ? 'west' : 'east'}`}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.400" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={by < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
          </svg>
        </button>
      ))}
    </section>
  );
}
