import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';

import { Countdown } from '../components/Countdown';
import { Globe } from '../components/Globe';
import { HowToPlay, Title } from '../components/HowToPlay';
import { Tomorrow, Trail } from '../components/Trail';
import { Face } from '../components/Traveller';
import { ButtonLink, Page } from '../components/ui';
import { getCircle, getDayResult, getPacks, getTrail, type Circle, type Daily, type Dare, type DayResult, type Pack, type PassportCountry, type Trail as Walk } from '../lib/api';
import { DEMO } from '../lib/brand';
import { countryArt, playable } from '../lib/countries';
import { describe, isNew } from '../lib/result';
import { calm, useSeen } from '../lib/seen';

const home = `${import.meta.env.BASE_URL}art/home`;

/** Remembered on this device, so the page is right at once: someone who has played never sees the instructions first. */
const PLAYED = 'roamly:played';
const hasPlayed = () => {
  try {
    return localStorage.getItem(PLAYED) === '1';
  } catch {
    return false;
  }
};

/** Globe, today's journey, then the other countries. The instructions stand in between only until the first game. */
export function Home({ daily, passport, dare }: { daily: Daily; passport: PassportCountry[]; dare?: Dare | null }) {
  const art = countryArt(daily.country_iso)!;
  const [last, setLast] = useState<DayResult | null>(null);
  const [packs, setPacks] = useState<Pack[]>([]);
  const [walk, setWalk] = useState<Walk | null>(null);
  const [circle, setCircle] = useState<Circle | null>(null);
  const [known] = useState(hasPlayed);
  const help = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    getTrail().then(setWalk).catch(() => {});
    getCircle().then(setCircle).catch(() => {});
    getPacks()
      .then((all) => setPacks(all.filter((p) => countryArt(p.country_iso))))
      .catch(() => {});
    getDayResult(false)
      .then((r) => r && isNew(r) && setLast(r))
      .catch(() => {});
  }, []);

  const returning = known || !!daily.run || passport.length > 0;
  useEffect(() => {
    try {
      if (returning) localStorage.setItem(PLAYED, '1');
    } catch {
      // private windows may refuse; the server's answer still decides
    }
  }, [returning]);

  const done = useMemo(() => new Set([...passport.map((p) => p.country_iso), ...packs.filter((p) => p.finished).map((p) => p.country_iso), ...(daily.run?.finished ? [daily.country_iso] : [])]), [passport, packs, daily]);
  const showHelp = () => {
    if (help.current) help.current.open = true;
    (help.current ?? document.getElementById('how'))?.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' });
  };

  return (
    <Page tab="Home" className="front">
      <section className={`hero ${daily.run?.finished ? 'finished' : ''}`}>
        <img src={`${home}/chart-left.webp`} alt="" className="chart west" />
        <img src={`${home}/chart-right.webp`} alt="" className="chart east" />
        <h1>Where will you roam today?</h1>
        <Globe today={daily.country_iso} packs={packs} done={done} />
        <Ticket daily={daily} returning={returning} next={packs.find((p) => !p.finished && p.country_iso !== daily.country_iso)} />
        <button type="button" onClick={showHelp} className="cover-help">
          How to play
        </button>
      </section>

      {DEMO && (
        <a href="#/expedition" className="five-door">
          <img src={`${import.meta.env.BASE_URL}art/expedition/jp-wide.webp`} alt="" />
          <span>
            <b>The Daily Five</b>
            <span>Five short games, one postcard to bring back to life</span>
          </span>
        </a>
      )}
      {dare && dare.open && !(dare.pack ? dare.played : daily.run?.finished) && (
        <a href={`#/d/${dare.code}`} className="waiting">
          <Face who={dare} className="w-14 shrink-0" />
          <span>
            <span className="block font-serif text-[20px] leading-tight font-bold">{dare.name} dares you</span>
            <span className="block text-[16px]">
              {dare.points} points in {dare.country}
            </span>
          </span>
        </a>
      )}
      {circle?.challenges
        .filter((c) => c.code !== dare?.code)
        .slice(0, 3)
        .map((c) => (
          <a key={c.code} href={`#/d/${c.code}`} className="waiting">
            <Face who={c} className="w-14 shrink-0" />
            <span>
              <span className="block font-serif text-[20px] leading-tight font-bold">{c.name} challenges you</span>
              <span className="block text-[16px]">
                {c.points} points in {c.country}
              </span>
            </span>
          </a>
        ))}
      {!!circle?.asks.length && (
        <a href="#/profile" className="waiting">
          <Face who={circle.asks[0]} className="w-14 shrink-0" />
          <span>
            <span className="block font-serif text-[20px] leading-tight font-bold">{circle.asks[0].name}</span>
            <span className="block text-[16px]">{circle.asks.length > 1 ? `and ${circle.asks.length - 1} more want to be friends` : 'wants to be friends'}</span>
          </span>
        </a>
      )}
      {last && <LastResult result={last} />}
      {returning && walk && (
        <div className="home-trail">
          <Trail walk={walk} />
          {daily.run?.finished && <Tomorrow walk={walk} />}
        </div>
      )}
      {!returning && <HowToPlay art={art} />}
      <Countries daily={daily} packs={packs} passport={passport} done={done} />
      {returning && (
        <details ref={help} className="help">
          <summary>How to play</summary>
          <HowToPlay art={art} />
        </details>
      )}
    </Page>
  );
}

/** Today's country as a travel ticket. */
function Ticket({ daily, next, returning }: { daily: Daily; next?: Pack; returning: boolean }) {
  const { run, country } = daily;
  return (
    <section aria-label="Today’s journey" className="ticket today">
      <div className="today-words">
        <p className="font-serif text-[clamp(17px,4.8vw,21px)] leading-tight font-semibold text-red italic">{run?.finished ? 'Explored today' : 'Today’s journey'}</p>
        <h2 className="font-serif text-[clamp(34px,10.4vw,50px)] leading-[1.05] font-bold">{country}</h2>
        {daily.theme && !run?.finished && <p className="font-serif text-[clamp(16px,4.6vw,20px)] leading-tight italic">{daily.theme}</p>}
        <p className="mt-1 text-[clamp(14px,4vw,17px)]">
          {run?.finished ? (
            <>
              {run.points} points. Next in <Countdown short />
            </>
          ) : (
            <>
              {daily.questions} questions · <Countdown short /> left
            </>
          )}
        </p>
      </div>
      <div className="today-stamp">
        <Waves />
        <img src={countryArt(daily.country_iso)!.cover} alt="" />
      </div>
      {run?.finished ? (
        <div className="today-go">
          <ButtonLink href={next ? `#/c/${next.country_iso}` : '#/share'}>{next ? `Next stop: ${next.country}` : 'Dare a friend'}</ButtonLink>
          <a href={next ? '#/share' : '#/today'} className="mt-1 flex min-h-11 items-center justify-center font-semibold text-teal underline underline-offset-4">
            {next ? `Dare a friend in ${country}` : 'See your map'}
          </a>
        </div>
      ) : (
        <div className="today-go">
          <ButtonLink href={returning ? '#/play' : '#/today'}>{run ? `Carry on in ${country}` : `Explore ${country}`}</ButtonLink>
        </div>
      )}
    </section>
  );
}

/** The wavy lines of a cancelled stamp */
const Waves = () => (
  <svg viewBox="0 0 70 40" aria-hidden="true" className="waves">
    {[5, 15, 25, 35].map((y) => (
      <path key={y} d={`M0 ${y}q8.750-7 17.500 0t17.500 0t17.500 0t17.500 0`} />
    ))}
  </svg>
);

/** Every country there is to collect, with how far the player got. */
function Countries({ daily, packs, passport, done }: { daily: Daily; packs: Pack[]; passport: PassportCountry[]; done: Set<string> }) {
  const today = daily.country_iso;
  const others = playable.filter(({ iso }) => iso !== today && (packs.some((p) => p.country_iso === iso) || done.has(iso)));
  if (!packs.length) return null;
  const list = [...others, ...playable.filter(({ iso }) => iso === today)];
  return (
    <section aria-labelledby="countries" className="countries">
      <img src={`${home}/sky.webp`} alt="" className="sky" />
      <Title id="countries">More countries to explore</Title>
      <p className="mt-1 text-[17px] min-[860px]:text-[19px]">{packs.some((p) => !p.finished || p.left) ? 'Finish a set today and the next one opens tomorrow.' : 'You’ve played every set so far. More are on the way.'}</p>
      <p className="mt-1 text-[17px] font-bold text-teal min-[860px]:text-[19px]">
        {done.size} of {list.length} explored
      </p>
      <ul className="shelf">
        {list.map(({ iso, art }, i) => {
          const pack = packs.find((p) => p.country_iso === iso);
          const { finished, points } = (iso === today ? daily.run : pack) ?? { finished: false, points: null };
          const waits = iso !== today && !!pack && !finished; // questions to answer now
          const say = finished ? (iso !== today && pack?.left ? 'More tomorrow' : `${points} points`) : iso === today ? 'Today' : !pack ? `${passport.find((p) => p.country_iso === iso)?.points ?? 0} points` : pack.started ? 'Carry on' : done.has(iso) ? 'New questions' : 'Explore';
          return (
            <ShelfItem key={iso} i={i}>
              <a href={iso === today ? '#/today' : pack ? `#/c/${iso}` : '#/passport'}>
                <span className="shelf-stamp">
                  <img src={art.cover} alt="" />
                  {done.has(iso) && <Postmark />}
                </span>
                <span className="block font-serif text-[clamp(23px,6.6vw,30px)] leading-tight font-bold italic">{art.name}</span>
                <span className={`font-serif text-[19px] font-semibold italic ${waits ? 'border-b-2 border-red text-red' : iso === today && !finished ? '' : 'text-teal'}`}>{say}</span>
              </a>
            </ShelfItem>
          );
        })}
      </ul>
    </section>
  );
}

/** A country that has been explored carries a postmark. */
const Postmark = () => (
  <svg viewBox="0 0 80 80" role="img" aria-label="Explored" className="postmark">
    <circle cx="40" cy="40" r="37" />
    <circle cx="40" cy="40" r="30" />
    <path d="M26 41l10 10 19-22" />
  </svg>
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
