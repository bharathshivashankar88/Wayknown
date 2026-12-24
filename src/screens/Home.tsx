import { useEffect, useState } from 'react';

import { Atlas } from '../components/Atlas';
import { MapGrid } from '../components/Board';
import { Countdown } from '../components/Countdown';
import { Tales } from '../components/Tales';
import { ButtonLink, Page } from '../components/ui';
import { getDayResult, getPassport, stampsOf, type Daily, type DayResult } from '../lib/api';
import { TAGLINE } from '../lib/brand';
import { COMING_SOON, countryArt, NEXT_UP, type CountryArt } from '../lib/countries';
import { describe, isNew } from '../lib/result';
import { taleToday } from '../lib/tales';

/** The front door: what roamly is, today's country, the stories and the road ahead. */
export function Home({ daily }: { daily: Daily }) {
  const art = countryArt(daily.country_iso)!;
  const { run } = daily;
  const [last, setLast] = useState<DayResult | null>(null);
  // a story opens for good once its stamp is earned; one more is open to everyone each day
  const [held, setHeld] = useState<number[]>([]);
  useEffect(() => {
    getDayResult(false)
      .then((r) => r && isNew(r) && setLast(r))
      .catch(() => {});
    getPassport()
      .then((all) => setHeld(all.find((c) => c.country_iso === daily.country_iso)?.stamps ?? []))
      .catch(() => {});
  }, [daily.country_iso]);
  const now = stampsOf(run);
  const today = taleToday();
  const open = art.stamps.map((_, i) => i === today || !!held[i] || !!now[i]);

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
              <a href="#/today" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
                See your map
              </a>
            ) : (
              <p>
                Today’s country. Closes in <Countdown className="font-bold" />
              </p>
            )}
          </div>
        </div>
        <Fan art={art} />
      </section>

      {last && <LastResult result={last} />}
      <How art={art} />
      <Tales art={art} iso={daily.country_iso} today={today} open={open} played={!!run?.finished} />
      <Atlas />
      <NextUp />
    </Page>
  );
}

/** Today's country in front, the others behind it like a hand of cards. */
const Fan = ({ art }: { art: CountryArt }) => (
  <div aria-hidden="true" className="fan">
    {COMING_SOON.map((c) => (
      <img key={c.name} src={c.src} alt="" />
    ))}
    <a href="#/today" tabIndex={-1}>
      <img src={art.cover} alt="" />
    </a>
  </div>
);

/** The whole game in three pictures. */
const How = ({ art }: { art: CountryArt }) => (
  <section aria-labelledby="how" className="mx-auto w-full max-w-[1100px] pt-12 pb-6 min-[860px]:pt-20 min-[860px]:pb-10">
    <h2 id="how" className="font-serif text-[clamp(28px,7.8vw,44px)] leading-tight font-bold text-balance">
      A small trip, every day
    </h2>
    <ol className="how">
      <li>
        <div className="how-pic">
          <div className="how-card">
            <p className="font-serif text-[21px] leading-tight font-bold">Name a city in Italy.</p>
            <p className="how-typed">Siena</p>
          </div>
        </div>
        <h3>Say what you know</h3>
        <p>Five questions, two tries each. There is never only one right answer.</p>
      </li>
      <li>
        <div className="how-pic">
          <div className="w-[190px]">
            <MapGrid art={art} explored={[2, 3, 5]} />
          </div>
        </div>
        <h3>Watch the map wake up</h3>
        <p>Every right answer brings a part of the country back in colour.</p>
      </li>
      <li>
        <div className="how-pic">
          {[0, 3, 4].map((i) => (
            <img key={i} src={art.stamps[i].src} alt="" loading="lazy" className="how-stamp" />
          ))}
        </div>
        <h3>Bring home a stamp</h3>
        <p>The fewer people who think of your answer, the rarer your stamp.</p>
      </li>
    </ol>
  </section>
);

/** Where the journey goes after this country. */
const NextUp = () => (
  <section aria-labelledby="next" className="mx-auto w-full max-w-[1100px] pt-12 pb-10 min-[860px]:pt-16">
    <h2 id="next" className="font-serif text-[clamp(27px,7.4vw,40px)] leading-tight font-bold">
      Where the map opens next
    </h2>
    <ul className="mt-5 grid gap-7 min-[860px]:grid-cols-3">
      {NEXT_UP.map((c) => (
        <li key={c.name} className="grid grid-cols-[42%_1fr] items-center gap-4 min-[860px]:block">
          <img src={c.src} alt="" loading="lazy" className="aspect-[540/448] w-full object-contain" />
          <div className="min-[860px]:mt-3">
            <h3 className="font-serif text-[23px] leading-tight font-bold">{c.name}</h3>
            <p className="mt-0.5 text-[17px] leading-snug">{c.line}</p>
          </div>
        </li>
      ))}
    </ul>
  </section>
);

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
