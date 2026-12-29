import { useEffect } from 'react';

import { Squares } from '../components/Squares';
import { Face, Marks, record } from '../components/Traveller';
import { Versus } from '../components/Versus';
import { ButtonLink, Page } from '../components/ui';
import { acceptDare, stampsInOrder, type Daily, type Dare } from '../lib/api';
import { countryArt } from '../lib/countries';

/** Where a friend's link lands: who sent it, what there is to beat, and one tap to the questions. */
export function Dared({ dare, daily, pack, onMet }: { dare: Dare; daily: Daily; pack: Daily | null; onMet: () => void }) {
  const art = countryArt(dare.country_iso)!;
  const run = (dare.pack ? pack : daily)?.run;
  const met = dare.open && run?.finished;
  const travelled = !!(met || daily.run?.finished || pack?.run?.finished);
  // someone who has played before becomes a companion right away
  useEffect(() => {
    if (!travelled) return;
    acceptDare(dare.code)
      .then((ok) => ok && (met || !dare.open) && onMet())
      .catch(() => {});
  }, [travelled, met, dare.code, dare.open, onMet]);
  return (
    <Page className="dared">
      <div className="ticket dared-card">
        {met ? (
          <>
            <Versus dare={dare} points={run.points} stamps={stampsInOrder(run)} />
            <ButtonLink href="#/" className="mt-4">
              Explore more countries
            </ButtonLink>
          </>
        ) : (
          <>
            <Face who={dare} className="mx-auto w-[min(34vw,18dvh,150px)]" />
            <p className="mt-2 font-serif text-[clamp(21px,6vw,27px)] leading-tight font-bold">
              {dare.name}
              <Marks who={dare} />
            </p>
            {record(dare) && <p className="text-[15px] text-navy-soft">{record(dare)}</p>}
            {dare.instagram && <p className="text-[17px] font-semibold text-teal">@{dare.instagram}</p>}
            <p className="font-serif text-[18px] text-red italic">{dare.open ? 'dares you to explore' : 'explored'}</p>
            <h1 className="font-serif text-[clamp(40px,12.5vw,60px)] leading-[1.05] font-bold">{dare.country}</h1>
            <div className="dared-score">
              <img src={art.cover} alt="" />
              <p>
                <span className="block font-serif text-[36px] leading-none font-bold">{dare.points}</span>
                <span className="block text-[15px]">{dare.open ? 'points to beat' : 'points'}</span>
                <Squares stamps={dare.stamps} className="mt-2" />
              </p>
            </div>
            <p className="mx-auto max-w-[300px] text-[16px] leading-snug">
              {dare.open ? 'The same five questions. Say something few others would: rare answers score more.' : daily.run?.finished ? 'That day is over, but you’re travel companions now. Find each other on the Friends board.' : `That day is over, but today’s country is ${daily.country}. Play it and you’ll see each other on the Friends board.`}
            </p>
            <ButtonLink href={dare.open && dare.pack ? `#/c/${dare.country_iso}/play` : daily.run?.finished && !dare.open ? '#/ranking/friends' : '#/play'} className="mt-3">
              {dare.open ? (run ? 'Carry on' : 'Take the dare') : daily.run?.finished ? 'See the Friends board' : `Explore ${daily.country}`}
            </ButtonLink>
            {!travelled && <p className="mt-2 text-[15px] text-navy-soft">Two minutes. No sign-up.</p>}
          </>
        )}
      </div>
      <a href="#/" className="dared-what">
        {travelled ? 'Home' : 'What is Wayknown?'}
      </a>
    </Page>
  );
}
