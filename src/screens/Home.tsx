import { useEffect, useState } from 'react';

import { MapGrid } from '../components/Board';
import { BrandLine, ButtonLink, Page, TextLink } from '../components/ui';
import { exploredBy, getDayResult, type Daily, type DayResult } from '../lib/api';
import { countryArt, NEXT_UP } from '../lib/countries';
import { describe, isNew } from '../lib/result';

export function Home({ daily }: { daily: Daily }) {
  const art = countryArt(daily.country_iso)!;
  const { run } = daily;
  const [last, setLast] = useState<DayResult | null>(null);
  useEffect(() => {
    getDayResult(false)
      .then((r) => r && isNew(r) && setLast(r))
      .catch(() => {});
  }, []);

  return (
    <Page tab="Today">
      <div className="screen" style={{ ['--rest' as string]: run?.finished ? '482px' : '450px' }}>
        <div className="map-box">
          <MapGrid art={art} explored={exploredBy(run)} teaser={run ? [] : art.teaser} />
        </div>
        <div className="flex flex-col gap-3 min-[860px]:gap-5">
          <div className="text-center">
            <BrandLine />
            <h1 className="font-serif text-[clamp(34px,10vw,42px)] leading-[1.08] font-bold min-[860px]:text-[52px]">{run?.finished ? `${daily.country} explored` : `Explore ${daily.country}`}</h1>
            <p className="mt-1 text-[18px]">
              {run?.finished ? `${run.score} of ${daily.questions} right, ${run.points} points` : `${daily.questions} questions. Open the map.`}
            </p>
          </div>
          {run?.finished ? (
            <>
              <ButtonLink href="#/share">Share your stamp</ButtonLink>
              <TextLink href="#/play/again" className="-my-1.5">
                Play again for fun
              </TextLink>
            </>
          ) : (
            <ButtonLink href="#/play" className="text-[25px]">
              {run ? 'Carry on' : 'Play today'}
            </ButtonLink>
          )}
          {last ? <LastResult result={last} /> : <NextUp />}
        </div>
      </div>
    </Page>
  );
}

const NextUp = () => (
  <section aria-labelledby="next">
    <h2 id="next" className="mb-1.5 text-[17px] font-bold">
      Coming soon
    </h2>
    <ul className="grid grid-cols-3 gap-3">
      {NEXT_UP.map((c) => (
        <li key={c.name}>
          <img src={c.src} alt={c.name} className="aspect-[3/2] w-full" />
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
    <a href="#/share/last" className="flex items-center gap-4 rounded-[18px] border-2 border-amber bg-stamp px-4 py-3">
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
