import { useEffect, useMemo, useState } from 'react';

import { Globe } from '../components/Globe';
import { Strip } from '../components/Strip';
import { ButtonLink, Page } from '../components/ui';
import { homeOf, land, open, ready, whole } from '../games/games';
import { getCircle, getDayResult, type Circle, type Daily, type Dare, type DayResult, type Explore } from '../lib/api';
import { countryArt } from '../lib/countries';
import { isNew } from '../lib/result';

const home = `${import.meta.env.BASE_URL}art/home`;

/** One question, one globe, one country to go to. Everything else has a page of its own. */
export function Home({ daily, all, dare }: { daily: Daily; all: Explore | null; dare?: Dare | null }) {
  const [last, setLast] = useState<DayResult | null>(null);
  const [circle, setCircle] = useState<Circle | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  useEffect(() => {
    getCircle().then(setCircle).catch(() => {});
    getDayResult(false)
      .then((r) => r && isNew(r) && setLast(r))
      .catch(() => {});
  }, []);
  const done = useMemo(() => new Set(all?.countries.filter((c) => whole(c.games)).map((c) => c.country_iso)), [all]);
  const news = newsOf(dare && dare.open && !(dare.pack ? dare.played : daily.run?.finished) ? dare : null, circle, last);

  // the country in front: the one chosen on the globe or in the row, or today's, or once that is finished the next one waiting
  const onward = left(all, daily.country_iso) === 0 ? all!.countries.find((c) => c.country_iso !== daily.country_iso && countryArt(c.country_iso) && c.games.some(ready)) : undefined;
  const at = (pick && countryArt(pick) ? pick : null) ?? onward?.country_iso ?? daily.country_iso;

  return (
    <Page tab="Home" className="front" right={<Find />}>
      <section className={`hero ${news ? 'has-news' : ''}`}>
        <img src={`${home}/chart-left.webp`} alt="" className="chart west" />
        <img src={`${home}/chart-right.webp`} alt="" className="chart east" />
        <div className="hero-words">
          <h1>
            Know your <span className="text-red">way</span> around the world
          </h1>
          <p className="aim">A new country daily. Name what others won’t.</p>
          {news && (
            <a href={news.href} className="news">
              <span>{news.text}</span>
            </a>
          )}
        </div>
        <Globe today={daily.country_iso} done={done} pick={pick} onPick={setPick} />
        <Strip today={daily.country_iso} at={at} done={done} onPick={setPick} />
        <Ticket daily={daily} all={all} iso={at} picked={!!pick} />
      </section>
    </Page>
  );
}

/** The way to every country by name, for those the globe is too small to show */
const Find = () => (
  <a href="#/countries" aria-label="Find a country" className="find">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" aria-hidden="true">
      <circle cx="10.500" cy="10.500" r="6.500" />
      <path d="M15.500 15.500 21 21" />
    </svg>
  </a>
);

/** The one thing worth knowing on arrival: a dare first, then friends, then yesterday's result. */
function newsOf(dare: Dare | null, circle: Circle | null, last: DayResult | null) {
  if (dare) return { href: `#/d/${dare.code}`, text: `${dare.name} dares you in ${dare.country}` };
  const c = circle?.challenges[0];
  if (c) return { href: `#/d/${c.code}`, text: `${c.name} challenges you in ${c.country}` };
  if (circle?.asks.length) return { href: '#/profile', text: circle.asks.length > 1 ? `${circle.asks.length} travellers want to be friends` : `${circle.asks[0].name} wants to be friends` };
  if (last) return { href: '#/share/last', text: `Your ${countryArt(last.country_iso)!.name} result is in` };
  return null;
}

/** How many games are still waiting in a country */
function left(all: Explore | null, iso: string) {
  const l = all && land(all, iso);
  return l ? open(l.games).filter(ready).length : null;
}

/** The next country to play as a travel ticket */
function Ticket({ daily, all, iso, picked }: { daily: Daily; all: Explore | null; iso: string; picked: boolean }) {
  const art = countryArt(iso)!;
  const n = left(all, iso);
  // today's five questions come first, one tap away; the country and its other games are behind the picture and the name
  const five = iso === daily.country_iso && (!all || land(all, iso)?.games.some((g) => g.game === 'rare' && g.state === 'new'));
  const home = all ? homeOf(iso, all) : '#/today';
  const begun = !!all && !!land(all, iso)?.games.some((g) => g.state === 'done' || g.state === 'going');
  return (
    <section aria-label="Next country" aria-live="polite" className="ticket next-stop">
      <a href={home} aria-label={`${art.name} and its games`} className="next-land">
      <img key={iso} src={art.cover} alt="" />
      <div className="min-w-0">
        <p>{five ? 'Today’s questions' : n === 0 ? 'All played today' : iso === daily.country_iso ? 'Today’s country' : picked ? 'Your pick' : 'Next stop'}</p>
        <h2 className={art.name.length > 10 ? 'long' : undefined}>{art.name}</h2>
      </div>
      </a>
      <ButtonLink href={five ? '#/play' : home}>{five ? 'Play' : n === 0 ? 'Open' : begun ? 'Carry on' : 'Explore'}</ButtonLink>
    </section>
  );
}
