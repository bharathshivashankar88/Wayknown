import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';

import { Atlas } from '../components/Atlas';
import { MapGrid } from '../components/Board';
import { Countdown } from '../components/Countdown';
import { Crowd } from '../components/Crowd';
import { Globe } from '../components/Globe';
import { ButtonLink, Page } from '../components/ui';
import { getDayResult, getPacks, type Daily, type DayResult, type Pack } from '../lib/api';
import { TAGLINE } from '../lib/brand';
import { countryArt, PACK_LINES, type CountryArt } from '../lib/countries';
import { describe, isNew } from '../lib/result';
import { useSeen } from '../lib/seen';

/** The front door: what roamly is, today's country, how it works and the road ahead. */
export function Home({ daily }: { daily: Daily }) {
  const art = countryArt(daily.country_iso)!;
  const { run } = daily;
  const [last, setLast] = useState<DayResult | null>(null);
  const [packs, setPacks] = useState<Pack[]>([]);
  useEffect(() => {
    getPacks()
      .then((all) => setPacks(all.filter((p) => countryArt(p.country_iso))))
      .catch(() => {});
    getDayResult(false)
      .then((r) => r && isNew(r) && setLast(r))
      .catch(() => {});
  }, []);
  const next = packs.find((p) => !p.finished);

  return (
    <Page tab="Home" className="front">
      <section className="cover">
        <div className="cover-words">
          <h1 className="font-serif leading-[1.02] font-bold tracking-[-0.015em]">{TAGLINE}</h1>
          <p className="cover-line">
            {run?.finished ? (
              <>
                You explored {daily.country}: {run.score} of {daily.questions} right, {run.points} points. New questions in <Countdown className="font-bold" />.
              </>
            ) : (
              'Answer five questions a day. Colour in the map, and bring home the stamps.'
            )}
          </p>
          <div className="cover-go">
            <ButtonLink href={run?.finished ? '#/share' : '#/today'}>{run?.finished ? 'Share your stamp' : run ? `Carry on in ${daily.country}` : `Explore ${daily.country}`}</ButtonLink>
            {run?.finished ? (
              <a href={next ? `#/c/${next.country_iso}` : '#/today'} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
                {next ? `Next stop: ${next.country}` : 'See your map'}
              </a>
            ) : (
              <p>
                Today’s country. Closes in <Countdown className="font-bold" />
              </p>
            )}
          </div>
        </div>
        <World today={daily.country_iso} packs={packs} />
      </section>

      {last && <LastResult result={last} />}
      <How art={art} />
      <Crowd />
      {packs.length > 0 && <Shelf packs={packs} />}
      <Atlas />
    </Page>
  );
}

/** Around the globe: three on each side. */
const RING = ['IT', 'EG', 'BR', 'JP', 'IN', 'MX'];

/** The turning globe with its flags, and every country's stamp around it. */
const World = ({ today, packs }: { today: string; packs: Pack[] }) => (
  <div className="world">
    <Globe />
    <ul>
      {RING.map((iso) => (
        <li key={iso}>
          <a href={iso === today ? '#/today' : `#/c/${iso}`} aria-label={`${countryArt(iso)!.name}${iso === today ? ', today’s country' : ''}`} tabIndex={iso === today || packs.some((p) => p.country_iso === iso) ? undefined : -1}>
            <img src={countryArt(iso)!.cover} alt="" />
            {iso === today && <span>Today</span>}
          </a>
        </li>
      ))}
    </ul>
  </div>
);

/** The whole game in three pictures. */
const How = ({ art }: { art: CountryArt }) => {
  const [type, typing] = useSeen<HTMLLIElement>();
  const [map, waking] = useSeen<HTMLLIElement>();
  const [fan, dealt] = useSeen<HTMLLIElement>();
  return (
  <section aria-labelledby="how" className="mx-auto w-full max-w-[1100px] pt-12 pb-6 min-[860px]:pt-20 min-[860px]:pb-10">
    <h2 id="how" className="font-serif text-[clamp(28px,7.8vw,44px)] leading-tight font-bold text-balance">
      A small trip, every day
    </h2>
    <ol className="how">
      <li ref={type}>
        <div className="how-pic">
          <div className="how-card">
            <p className="font-serif text-[21px] leading-tight font-bold">Name a city in Norway.</p>
            <Typed word="Bergen" go={typing} />
          </div>
        </div>
        <h3>Say what you know</h3>
        <p>Five questions, two tries each. There is never only one right answer.</p>
      </li>
      <li ref={map}>
        <div className="how-pic">
          <div className="waking w-[190px]">
            <MapGrid art={art} explored={waking ? [2, 3, 5] : []} />
          </div>
        </div>
        <h3>Watch the map wake up</h3>
        <p>Every right answer brings a part of the country back in colour.</p>
      </li>
      <li ref={fan}>
        <div className={`how-pic fan ${dealt ? 'dealt' : ''}`}>
          {[0, 3, 4].map((i) => (
            <img key={i} src={art.stamps[i].src} alt="" loading="lazy" className="how-stamp" />
          ))}
        </div>
        <h3>Bring home a stamp</h3>
        <p>Five kinds, from Common to Legendary. Fill your passport with them.</p>
      </li>
    </ol>
  </section>
  );
};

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

/** Every open country, with how far the player got. */
const Shelf = ({ packs }: { packs: Pack[] }) => (
  <section aria-labelledby="shelf" className="mx-auto w-full max-w-[1100px] pt-12 pb-10 min-[860px]:pt-16">
    <h2 id="shelf" className="font-serif text-[clamp(28px,7.8vw,44px)] leading-tight font-bold text-balance">
      More countries to explore
    </h2>
    <p className="mt-1.5 text-[17px] min-[860px]:text-[19px]">Open any day. Play each one once, and fill your passport.</p>
    <ul className="mt-6 grid gap-x-7 gap-y-8 min-[560px]:grid-cols-2 min-[860px]:grid-cols-3">
      {packs.map((p, i) => (
        <ShelfItem key={p.country_iso} i={i}>
          <a href={`#/c/${p.country_iso}`} className="group block">
            <img src={countryArt(p.country_iso)!.cover} alt="" loading="lazy" className="aspect-[560/500] w-full object-contain drop-shadow-[0_5px_9px_rgba(70,45,10,0.28)] transition-transform duration-300 group-hover:-rotate-1" />
            <span className="mt-3 flex items-baseline justify-between gap-3">
              <span className="font-serif text-[26px] leading-tight font-bold">{p.country}</span>
              <span className={`shrink-0 text-[16px] font-bold ${p.finished ? 'text-teal' : 'text-red-deep'}`}>{p.finished ? `${p.points} points` : p.started ? 'Carry on' : 'Explore'}</span>
            </span>
            <span className="mt-0.5 block text-[17px] leading-snug">{PACK_LINES[p.country_iso]}</span>
          </a>
        </ShelfItem>
      ))}
    </ul>
  </section>
);

/** A stamp that is pressed onto the page as it comes into view. */
function ShelfItem({ i, children }: { i: number; children: ReactNode }) {
  const [ref, seen] = useSeen<HTMLLIElement>();
  return (
    <li ref={ref} className={seen ? 'shelf-item pressed' : 'shelf-item'} style={{ ['--i' as string]: i % 3 } as CSSProperties}>
      {children}
    </li>
  );
}

/** Waiting for the player the next morning, until they have looked at it. */
function LastResult({ result }: { result: DayResult }) {
  const { big, small, ink } = describe(result);
  const art = countryArt(result.country_iso)!;
  return (
    <a href="#/share/last" className="mx-auto mt-6 flex w-full max-w-[560px] items-center gap-4 rounded-[18px] border-2 border-amber bg-stamp px-4 py-3">
      <img src={art.stamps[(result.stamp ?? 1) - 1].small} alt="" className={`h-[74px] w-auto shrink-0 -rotate-3 ${result.stamp ? '' : 'unearned'}`} />
      <span className="min-w-0">
        <span className="block text-[15px]">Your result in {art.name}</span>
        <span className="block font-serif text-[25px] leading-tight font-bold" style={{ color: ink }}>
          {big} <span className="font-sans text-[16px]">{small}</span>
        </span>
        <span className="block text-[15px] font-semibold text-teal">See your stamp</span>
      </span>
    </a>
  );
}
