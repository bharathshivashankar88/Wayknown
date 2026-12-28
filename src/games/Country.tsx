import { useEffect, useState } from 'react';

import { Back, Button, ButtonLink, Page, TextLink } from '../components/ui';
import { getToBeat, type Explore, type GameState, type ToBeat } from '../lib/api';
import { BRAND, DEMO, LINK } from '../lib/brand';
import { flagEmoji } from '../lib/dare';
import { Ask } from './Help';
import { art, count, FULL, GAMES, homeOf, hrefOf, land, open, ready, whole, wide } from './games';
import './games.css';

/** A country and its games. Each game, once finished, gives its part of the postcard the colour back for good. */
export function Country({ iso, all, view }: { iso: string; all: Explore; view?: 'stamp' }) {
  const { country, games } = land(all, iso)!;
  const [beat, setBeat] = useState<ToBeat | null>(null);
  useEffect(() => {
    let gone = false;
    getToBeat(iso)
      .then((b) => !gone && setBeat(b))
      .catch(() => {}); // the games play just as well without it
    return () => {
      gone = true;
    };
  }, [iso]);
  const today = iso === all.today;
  const there = open(games);
  const next = games.find(ready);
  if (view === 'stamp' && whole(games)) return <Complete iso={iso} country={country} games={there} all={all} />;
  // the next country with something to play, for when this one is finished for the day
  const onward = all.countries.find((c) => c.country_iso !== iso && c.games.some(ready));

  return (
    <Page tab="Home" className="games">
      <div className="flex items-center justify-between gap-3">
        <Back href="#/">Home</Back>
        <Purse points={all.points} />
      </div>
      <div className="five-top">
        <div>
          <p className="font-serif text-[clamp(18px,5vw,24px)] font-semibold text-red italic">{today ? 'Today’s country' : 'Explore'}</p>
          <h1 className="font-serif text-[clamp(44px,13vw,72px)] leading-[0.98] font-bold">{country}</h1>
        </div>
      </div>
      <a href={`#/ranking/today/all/${iso}`} className="five-beat">
        <span>
          {!beat ? (
            'Today’s ranking'
          ) : !beat.top ? (
            'No scores yet today. Set the first one.'
          ) : (
            <>
              <b>{count(beat.top.points)}</b> {beat.top.me ? 'in total. You lead today' : `in total to beat today, by ${beat.top.name}`}
            </>
          )}
        </span>
      </a>
      <Panorama iso={iso} country={country} lit={there.map((g) => g.ever)} />
      {whole(games) && (
        <a href={`${homeOf(iso, all)}/stamp`} className="five-sum">
          See your Expedition stamp
        </a>
      )}
      <ul className="five-list">
        {GAMES.filter(({ id }) => there.some((g) => g.game === id)).map(({ id, name, about }) => {
          const g = games.find((x) => x.game === id)!;
          const top = beat?.games[id];
          const say =
            g.state === 'done'
              ? top?.me && top.points === g.points
                ? `${g.points} points, today’s best`
                : `${g.points} points${top ? `. Best today: ${top.points}` : ''}`
              : g.state === 'waits'
                ? `Opens when ${country} is today’s country`
                : !beat
                  ? about
                  : top
                    ? `${top.points >= FULL ? 'Match' : 'Beat'} ${top.points} today`
                    : 'Be the first today';
          const inside = (
            <>
              <img src={art(id)} alt="" />
              <span className="min-w-0">
                <b>{name}</b>
                <small className={ready(g) && beat ? 'goal' : ''}>{say}</small>
              </span>
              {ready(g) ? <i className="play">{g.state === 'going' ? 'Carry on' : 'Play'}</i> : g.state === 'done' ? <Tick /> : null}
            </>
          );
          // a finished Rare Finds leads to its stamps and the dare; the others have nothing more to show
          const to = ready(g) ? hrefOf(iso, id, all) : g.state === 'done' && id === 'rare' ? (today ? '#/share' : `#/c/${iso}/share`) : null;
          return (
            <li key={id}>
              {to ? (
                <a href={to} className="five-game">
                  {inside}
                </a>
              ) : (
                <div className={`five-game ${g.state === 'done' ? '' : 'shut'}`}>{inside}</div>
              )}
              <Ask id={id} iso={iso} words />
            </li>
          );
        })}
      </ul>
      {!next && (
        <div className="five-go">
          {onward ? <ButtonLink href={homeOf(onward.country_iso, all)}>Next stop: {onward.country}</ButtonLink> : <ButtonLink href="#/passport">See your passport</ButtonLink>}
        </div>
      )}
      {today && games[0].state === 'done' && <TextLink href="#/play/again">Play Rare Finds again for fun</TextLink>}
    </Page>
  );
}

/** Every point ever earned */
export const Purse = ({ points }: { points: number }) => (
  <a href="#/profile" className="purse" aria-label={`${count(points)} points saved. Your profile`}>
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10.500" />
      <path d="M12 5.500l1.900 4.300 4.600.500-3.400 3.100.950 4.600L12 15.700 7.950 18l.950-4.600L5.500 10.300l4.600-.500z" />
    </svg>
    <b>{count(points)}</b> points
  </a>
);

const Tick = () => (
  <svg viewBox="0 0 32 32" role="img" aria-label="Done for today" className="five-tick">
    <circle cx="16" cy="16" r="15" />
    <path d="M9.500 16.500l4.500 4.500 8.500-9.500" />
  </svg>
);

/** One wide painting in as many parts as there are games. */
function Panorama({ iso, country, lit }: { iso: string; country: string; lit: boolean[] }) {
  const n = lit.filter(Boolean).length;
  return (
    <div role="img" aria-label={`Postcard of ${country}, ${n} of ${lit.length} parts in colour`} className={`panorama ${n === lit.length ? 'whole' : ''}`} style={{ gridTemplateColumns: `repeat(${lit.length}, 1fr)` }}>
      {lit.map((on, i) => (
        <span key={i} data-on={on} style={slice(iso, i, lit.length)} />
      ))}
    </div>
  );
}
export const slice = (iso: string, i: number, of: number) => ({ backgroundImage: `url(${wide(iso)})`, backgroundSize: `${of * 100}% 100%`, backgroundPosition: `${(i / (of - 1)) * 100}% 0` });

/** The Expedition stamp: every game of a country finished at least once. It can be opened again whenever the player likes. */
function Complete({ iso, country, games, all }: { iso: string; country: string; games: GameState[]; all: Explore }) {
  const [note, setNote] = useState('');
  const total = games.reduce((a, g) => a + (g.best ?? 0), 0);
  const most = count(FULL * games.length);
  const label = (id: string) => GAMES.find((g) => g.id === id)!.name;
  const text = [`${DEMO ? 'Sample: ' : ''}${BRAND}. ${country} ${flagEmoji(iso)}`, ...games.map((g) => `${label(g.game)}: ${g.best}`), '', `Expedition: ${count(total)} / ${most}`, 'Can you beat my expedition?', `${LINK}${DEMO ? '?demo' : ''}#/c/${iso}`].join('\n');
  const share = async () => {
    try {
      if (navigator.share) return await navigator.share({ text });
      await navigator.clipboard.writeText(text);
      setNote('Copied. Paste it to a friend.');
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setNote('Sharing didn’t work here. Try again in a moment.');
    }
  };
  return (
    <Page tab="Home" className="games">
      <section className="reveal">
        <h1 className="font-serif text-[clamp(31px,9vw,54px)] leading-tight font-bold">Expedition complete!</h1>
        <p className="font-serif text-[clamp(18px,5vw,24px)]">Every game in {country}</p>
        <div className="wide-stamp lands-wide">
          <img src={wide(iso)} alt={`Expedition stamp of ${country}`} />
          <b>{country}</b>
          <em>Expedition</em>
        </div>
      </section>
      <div className="reveal-side">
        <p className="reveal-score">
          <strong>{count(total)}</strong> / {most} points
        </p>
        <p className="text-center text-[17px]">Your best in every game, added up.</p>
        <ul className="reveal-games" style={{ gridTemplateColumns: `repeat(${games.length}, minmax(0, 1fr))` }}>
          {games.map((g) => (
            <li key={g.game}>
              <img src={art(g.game)} alt="" />
              <b>{g.best}</b>
              <span>{label(g.game)}</span>
            </li>
          ))}
        </ul>
        <Button onClick={share}>Share expedition</Button>
        <p role="status" className="text-center text-[16px] font-semibold text-teal empty:hidden">
          {note}
        </p>
        <TextLink href={homeOf(iso, all)}>Back to {country}</TextLink>
      </div>
    </Page>
  );
}
