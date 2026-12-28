import { useEffect, useMemo, useRef, useState } from 'react';

import { Countdown } from '../components/Countdown';
import { Globe } from '../components/Globe';
import { Title } from '../components/HowToPlay';
import { Tomorrow, Trail } from '../components/Trail';
import { Face } from '../components/Traveller';
import { ButtonLink, Page } from '../components/ui';
import { getCircle, getDayResult, getTrail, type Circle, type Daily, type Dare, type DayResult, type Explore, type GameState, type PassportCountry, type Trail as Walk } from '../lib/api';
import { Ask, Guides } from '../games/Help';
import { art, count, GAMES, homeOf, hrefOf, land, open, ready, whole } from '../games/games';
import { countryArt, playable, type CountryArt } from '../lib/countries';
import { describe, isNew } from '../lib/result';
import { calm } from '../lib/seen';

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
    (help.current ?? document.getElementById('how-all'))?.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' });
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
      {all && (
        <div className="pick">
          <Countries all={all} />
          <Games all={all} />
          <Everywhere all={all} />
        </div>
      )}
      {!returning && (
        <section aria-labelledby="how-all" className="help-open">
          <Title id="how-all">How to play</Title>
          <Guides iso={daily.country_iso} />
        </section>
      )}
      {returning && (
        <details ref={help} className="help">
          <summary>How to play</summary>
          <Guides iso={daily.country_iso} />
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

type Land = { iso: string; art: CountryArt; games: GameState[] };
/** Every open country, today's first, then those begun, then the painted ones, then the rest by name. */
const landsOf = (all: Explore): Land[] => {
  const lands = playable.flatMap(({ iso, art }) => {
    const l = land(all, iso);
    return l ? [{ iso, art, games: l.games }] : [];
  });
  const begun = (l: Land) => l.games.some((g) => g.ever || g.state === 'going');
  const rank = (l: Land) => (l.iso === all.today ? 0 : !l.games.some(ready) ? 4 : begun(l) ? 1 : l.art.map ? 3 : 2);
  return lands.sort((a, b) => rank(a) - rank(b) || (rank(a) > 2 ? a.art.name.localeCompare(b.art.name) : 0));
};

/** One country in a list. The little squares are its games, in colour once played. */
function LandLink({ iso, art, games, all }: Land & { all: Explore }) {
  const there = open(games);
  const n = there.filter(ready).length;
  return (
    <a href={homeOf(iso, all)}>
      <span className="pick-stamp">
        <img src={art.thumb} alt="" loading="lazy" width="160" height="143" />
        {whole(games) && <Postmark />}
      </span>
      <span className="min-w-0">
        <b>{art.name}</b>
        <span role="img" aria-label={`${there.filter((g) => g.ever).length} of ${there.length} games finished`} className="pips">
          {there.map((g) => (
            <i key={g.game} data-on={g.ever} />
          ))}
        </span>
        <em className={n ? 'go' : ''}>{n ? `${n} to play` : there.some((g) => g.left) ? 'More tomorrow' : 'All played'}</em>
      </span>
    </a>
  );
}

function Countries({ all }: { all: Explore }) {
  return (
    <section aria-labelledby="countries" className="pick-lands">
      <h2 id="countries">Choose a country</h2>
      <ul>
        {landsOf(all)
          .slice(0, GAMES.length)
          .map((l) => (
            <li key={l.iso}>
              <LandLink {...l} all={all} />
            </li>
          ))}
      </ul>
    </section>
  );
}

/** Every country there is, one tap away, and quick to find by name. */
function Everywhere({ all }: { all: Explore }) {
  const [shown, setShown] = useState(false);
  const [find, setFind] = useState('');
  const lands = useMemo(() => landsOf(all).sort((a, b) => a.art.name.localeCompare(b.art.name)), [all]);
  const plain = (t: string) => t.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  const some = lands.filter((l) => plain(l.art.name).includes(plain(find.trim())));
  if (lands.length <= GAMES.length) return null;
  return (
    <section aria-label="All countries" className="everywhere">
      {!shown ? (
        <button type="button" onClick={() => setShown(true)} className="all-lands">
          See all {lands.length} countries
        </button>
      ) : (
        <>
          <label>
            <span>Find a country</span>
            <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Type a name" autoComplete="off" />
          </label>
          <ul>
            {some.map((l) => (
              <li key={l.iso}>
                <LandLink {...l} all={all} />
              </li>
            ))}
          </ul>
          {!some.length && <p role="status">No country by that name is open yet.</p>}
        </>
      )}
    </section>
  );
}

/** The five games. Each opens where it can be played now, today's country first. */
function Games({ all }: { all: Explore }) {
  const order = [...all.countries].sort((a, b) => Number(b.country_iso === all.today) - Number(a.country_iso === all.today));
  return (
    <section aria-labelledby="games" className="pick-games">
      <h2 id="games">Or a game</h2>
      <ul>
        {GAMES.map(({ id, name, about }) => {
          const at = order.find((c) => c.games.some((g) => g.game === id && ready(g)));
          const inside = (
            <>
              <img src={art(id)} alt="" />
              <span className="min-w-0">
                <b>{name}</b>
                <small>{about}</small>
                <em className={at ? 'go' : ''}>{at ? `In ${at.country}` : 'More tomorrow'}</em>
              </span>
            </>
          );
          return (
            <li key={id}>
              {at ? <a href={hrefOf(at.country_iso, id, all)}>{inside}</a> : <div>{inside}</div>}
              <Ask id={id} iso={all.today} />
            </li>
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
