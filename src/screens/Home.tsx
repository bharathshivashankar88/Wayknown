import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';

import { Countdown } from '../components/Countdown';
import { Globe } from '../components/Globe';
import { HowToPlay, Title } from '../components/HowToPlay';
import { Tomorrow, Trail } from '../components/Trail';
import { Face } from '../components/Traveller';
import { ButtonLink, Page } from '../components/ui';
import { getCircle, getDayResult, getTrail, type Circle, type Daily, type Dare, type DayResult, type Explore, type PassportCountry, type Trail as Walk } from '../lib/api';
import { art, count, GAMES, homeOf, hrefOf, land, open, ready, whole } from '../games/games';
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

/** Globe, today's country, every country, every game. The instructions are open only until the first game. */
export function Home({ daily, all, passport, dare }: { daily: Daily; all: Explore | null; passport: PassportCountry[]; dare?: Dare | null }) {
  const map = countryArt(daily.country_iso)!;
  const [last, setLast] = useState<DayResult | null>(null);
  const [walk, setWalk] = useState<Walk | null>(null);
  const [circle, setCircle] = useState<Circle | null>(null);
  const [known] = useState(hasPlayed);
  const help = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    getTrail().then(setWalk).catch(() => {});
    getCircle().then(setCircle).catch(() => {});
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

  const done = useMemo(() => new Set(all?.countries.filter((c) => whole(c.games)).map((c) => c.country_iso)), [all]);
  const showHelp = () => {
    if (help.current) help.current.open = true;
    (help.current ?? document.getElementById('how'))?.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' });
  };

  return (
    <Page tab="Home" className="front">
      <section className="hero">
        <img src={`${home}/chart-left.webp`} alt="" className="chart west" />
        <img src={`${home}/chart-right.webp`} alt="" className="chart east" />
        <div className="hero-words">
          <h1>Where will you roam today?</h1>
          {!!all?.points && (
            <a href="#/profile" className="saved">
              <b>{count(all.points)}</b> points saved
            </a>
          )}
        </div>
        <Globe today={daily.country_iso} done={done} />
        <Ticket daily={daily} all={all} />
        <button type="button" onClick={showHelp} className="cover-help">
          How to play
        </button>
      </section>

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
      <Countries all={all} />
      {all && <Games all={all} />}
      {!returning && <HowToPlay art={map} />}
      {returning && (
        <details ref={help} className="help">
          <summary>How to play</summary>
          <HowToPlay art={map} />
        </details>
      )}
    </Page>
  );
}

/** Today's country as a travel ticket, with its games. */
function Ticket({ daily, all }: { daily: Daily; all: Explore | null }) {
  const { country_iso: iso, country } = daily;
  const games = all ? land(all, iso)?.games : undefined;
  const there = games ? open(games) : [];
  const played = there.filter((g) => g.state === 'done');
  const finished = there.length > 0 && !there.some(ready);
  const onward = all?.countries.find((c) => c.country_iso !== iso && c.games.some(ready));
  return (
    <section aria-label="Today’s country" className="ticket today">
      <div className="today-words">
        <p className="font-serif text-[clamp(17px,4.8vw,21px)] leading-tight font-semibold text-red italic">{finished ? 'Explored today' : 'Today’s country'}</p>
        <h2 className="font-serif text-[clamp(34px,10.4vw,50px)] leading-[1.05] font-bold">{country}</h2>
        <p className="mt-0.5 min-h-[1.5em] text-[clamp(14px,4vw,17px)]">
          {there.length > 0 && (finished ? 'All games played' : played.length ? `${played.length} of ${there.length} games played` : `${there.length} games to play`)}
        </p>
        <p className="text-[clamp(14px,4vw,17px)]">
          <Countdown short /> {finished ? 'until the next country' : 'left'}
        </p>
      </div>
      <div className="today-stamp">
        <Waves />
        <img src={countryArt(iso)!.cover} alt="" />
      </div>
      <div className="today-go">
        {finished && onward ? <ButtonLink href={`#/c/${onward.country_iso}`}>Next stop: {onward.country}</ButtonLink> : <ButtonLink href="#/today">{finished ? `See ${country}` : played.length || there.some((g) => g.state === 'going') ? `Carry on in ${country}` : `Explore ${country}`}</ButtonLink>}
      </div>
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

/** Every open country. The little squares are its games, in colour once played: the postcard on its page. */
function Countries({ all }: { all: Explore | null }) {
  const lands = playable.flatMap(({ iso, art }) => {
    const l = all && land(all, iso);
    return l ? [{ iso, art, games: l.games }] : [];
  });
  if (!lands.length) return null;
  // today's first, then those with something to play
  const rank = (l: (typeof lands)[number]) => (l.iso === all!.today ? 0 : l.games.some(ready) ? 1 : 2);
  lands.sort((a, b) => rank(a) - rank(b));
  return (
    <section aria-labelledby="countries" className="countries">
      <img src={`${home}/sky.webp`} alt="" className="sky" />
      <Title id="countries">Choose a country</Title>
      <p className="mt-1 text-[17px] min-[860px]:text-[19px]">Play each game once to finish its postcard. New ones open every day until you’ve had them all.</p>
      <ul className="shelf">
        {lands.map(({ iso, art, games }, i) => {
          const there = open(games);
          const n = there.filter(ready).length;
          return (
            <ShelfItem key={iso} i={i}>
              <a href={homeOf(iso, all!)}>
                <span className="shelf-stamp">
                  <img src={art.cover} alt="" />
                  {whole(games) && <Postmark />}
                </span>
                <span className="block font-serif text-[clamp(23px,6.6vw,30px)] leading-tight font-bold italic">{art.name}</span>
                <span role="img" aria-label={`${there.filter((g) => g.ever).length} of ${there.length} games finished`} className="pips">
                  {there.map((g) => (
                    <i key={g.game} data-on={g.ever} />
                  ))}
                </span>
                <span className={`font-serif text-[18px] font-semibold italic ${n ? 'text-red' : 'text-teal'}`}>{n ? `${n} to play` : there.some((g) => g.left) ? 'More tomorrow' : 'All played'}</span>
              </a>
            </ShelfItem>
          );
        })}
      </ul>
    </section>
  );
}

/** The five games. Each opens where it can be played now, today's country first. */
function Games({ all }: { all: Explore }) {
  const order = [...all.countries].sort((a, b) => Number(b.country_iso === all.today) - Number(a.country_iso === all.today));
  return (
    <section aria-labelledby="games" className="choose">
      <Title id="games">Or choose a game</Title>
      <ul>
        {GAMES.map(({ id, name, about }) => {
          const at = order.find((c) => c.games.some((g) => g.game === id && ready(g)));
          const inside = (
            <>
              <img src={art(id)} alt="" />
              <span>
                <b>{name}</b>
                <small>{about}</small>
                <em>{at ? `Play in ${at.country}` : 'More tomorrow'}</em>
              </span>
            </>
          );
          return <li key={id}>{at ? <a href={hrefOf(at.country_iso, id, all)}>{inside}</a> : <div>{inside}</div>}</li>;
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
