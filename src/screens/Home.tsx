import { useEffect, useState } from 'react';

import { MapGrid } from '../components/Board';
import { TaleCard, Tales } from '../components/Tales';
import { BrandLine, ButtonLink, Page, TextLink } from '../components/ui';
import { exploredBy, getDayResult, getPassport, stampsOf, type Daily, type DayResult } from '../lib/api';
import { countryArt, NEXT_UP } from '../lib/countries';
import { describe, isNew } from '../lib/result';
import { taleToday } from '../lib/tales';

export function Home({ daily }: { daily: Daily }) {
  const art = countryArt(daily.country_iso)!;
  const { run } = daily;
  const [last, setLast] = useState<DayResult | null>(null);
  useEffect(() => {
    getDayResult(false)
      .then((r) => r && isNew(r) && setLast(r))
      .catch(() => {});
  }, []);

  // a story opens for good once its stamp is earned; one more is open to everyone each day
  const [held, setHeld] = useState<number[]>([]);
  useEffect(() => {
    getPassport()
      .then((all) => setHeld(all.find((c) => c.country_iso === daily.country_iso)?.stamps ?? []))
      .catch(() => {});
  }, [daily.country_iso]);
  const now = run?.practice ? [] : stampsOf(run);
  const today = taleToday();
  const open = art.stamps.map((_, i) => i === today || !!held[i] || !!now[i]);

  return (
    <Page tab="Today">
      <div className="screen home" style={{ ['--rest' as string]: run?.finished ? '480px' : '446px' }}>
        <div className="map-box">
          <MapGrid art={art} explored={exploredBy(run)} teaser={run ? [] : art.teaser} />
        </div>
        <div className="flex flex-col gap-3 min-[860px]:gap-5">
          <div className="text-center">
            <BrandLine />
            <h1 className="font-serif text-[clamp(34px,10vw,42px)] leading-[1.08] font-bold min-[860px]:text-[52px]">{run?.finished ? `${daily.country} explored` : `Explore ${daily.country}`}</h1>
            <p className="mt-1 text-[clamp(16px,4.3vw,18px)] text-balance min-[860px]:text-[20px]">
              {run?.finished ? `${run.score} of ${daily.questions} right, ${run.points} points` : `The map has lost its colours. ${daily.questions} answers bring them back.`}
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
          {last ? <LastResult result={last} /> : <TaleCard art={art} iso={daily.country_iso} n={today} />}
        </div>
      </div>
      <Tales art={art} iso={daily.country_iso} today={today} open={open} played={!!run?.finished} />
      <NextUp />
    </Page>
  );
}

/** Where the journey goes after this country. */
const NextUp = () => (
  <section aria-labelledby="next" className="mx-auto w-full max-w-[1100px] pt-12 pb-10 min-[860px]:pt-16">
    <h2 id="next" className="font-serif text-[clamp(27px,7.4vw,40px)] leading-tight font-bold">
      Where the map opens next
    </h2>
    <ul className="mt-5 grid gap-7 min-[860px]:grid-cols-3">
      {NEXT_UP.map((c) => (
        <li key={c.name} className="grid grid-cols-[42%_1fr] items-center gap-4 min-[860px]:block">
          <img src={c.src} alt="" loading="lazy" className="aspect-[3/2] w-full rounded-lg object-cover" />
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
