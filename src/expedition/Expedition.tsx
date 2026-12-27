import { useState } from 'react';

import { Countdown } from '../components/Countdown';
import { Back, Button, ButtonLink, ClockIcon, Page, TextLink } from '../components/ui';
import type { Daily } from '../lib/api';
import { BRAND, LINK } from '../lib/brand';
import { LocalTable, Pinpoint, TimeTraveller, Where } from './Play';
import { art, FULL, GAMES, sum, useResults, type Id } from './games';
import './expedition.css';

/** The Daily Five: five short games that bring one wide postcard back to life. Sample version only. */
export default function Expedition({ route, daily }: { route: string; daily: Daily }) {
  const results = useResults();
  const points = (id: Id): number | null => (id === 'rare' ? (daily.run?.finished ? daily.run.points : null) : results[id] ? sum(results[id]) : null);
  const name = route.split('/')[2] as Id | 'stamp' | undefined;
  const after = GAMES.find((g) => points(g.id) === null && g.id !== name);
  const done = GAMES.filter((g) => points(g.id) !== null).length;
  const total = GAMES.reduce((a, g) => a + (points(g.id) ?? 0), 0);
  if (name === 'pinpoint') return <Pinpoint key="p" next={after} />;
  if (name === 'where') return <Where key="w" next={after} />;
  if (name === 'table') return <LocalTable key="l" next={after} />;
  if (name === 'time') return <TimeTraveller key="t" next={after} />;
  if (name === 'stamp' && done === GAMES.length) return <Complete total={total} points={points} country={daily.country} />;

  return (
    <Page tab="Home" className="expedition">
      <Back href="#/">Home</Back>
      <div className="five-top">
        <div>
          <p className="font-serif text-[clamp(19px,5.4vw,26px)] font-bold">The Daily Five</p>
          <h1 className="font-serif text-[clamp(44px,13vw,72px)] leading-[0.98] font-bold">{daily.country}</h1>
        </div>
        <p className="five-clock">
          <ClockIcon />
          <span>
            <Countdown short /> left
          </span>
        </p>
      </div>
      <Panorama lit={GAMES.map((g) => points(g.id) !== null)} />
      <div className="five-sum">
        <span>
          {done} of {GAMES.length} games
        </span>
        <span>
          {total} / {(FULL * GAMES.length).toLocaleString('en-IN')} points
        </span>
      </div>
      <ul className="five-list">
        {GAMES.map((g) => {
          const got = points(g.id);
          return (
            <li key={g.id}>
              <a href={got === null ? g.href : g.id === 'rare' ? '#/today' : g.href} className="five-game">
                <img src={art(g.id)} alt="" />
                <span className="min-w-0">
                  <b>{g.name}</b>
                  <small>{got === null ? g.about : `${got} of ${FULL} points`}</small>
                </span>
                {got === null ? <i className="play">Play</i> : <Tick />}
              </a>
            </li>
          );
        })}
      </ul>
      <div className="five-prize">
        <div className={`wide-stamp small ${done === GAMES.length ? '' : 'locked'}`}>
          <img src={art('jp-wide')} alt="" />
        </div>
        <p>
          <b>Expedition stamp</b>
          <span>{done === GAMES.length ? 'It’s yours.' : 'Finish all five to reveal it.'}</span>
        </p>
      </div>
      <div className="five-go">
        {done === GAMES.length ? <ButtonLink href="#/expedition/stamp">Reveal your stamp</ButtonLink> : <ButtonLink href={after!.href}>{done ? `Play ${after!.name}` : 'Start expedition'}</ButtonLink>}
      </div>
    </Page>
  );
}

const Tick = () => (
  <svg viewBox="0 0 32 32" role="img" aria-label="Complete" className="five-tick">
    <circle cx="16" cy="16" r="15" />
    <path d="M9.500 16.500l4.500 4.500 8.500-9.500" />
  </svg>
);

/** One wide painting in five parts. A finished game gives its part the colour back. */
export function Panorama({ lit }: { lit: boolean[] }) {
  const n = lit.filter(Boolean).length;
  return (
    <div role="img" aria-label={`Postcard of Japan, ${n} of 5 parts in colour`} className={`panorama ${n === lit.length ? 'whole' : ''}`}>
      {lit.map((on, i) => (
        <span key={i} data-on={on} style={{ backgroundImage: `url(${art('jp-wide')})`, backgroundPosition: `${i * 25}% 0` }} />
      ))}
    </div>
  );
}

function Complete({ total, points, country }: { total: number; points: (id: Id) => number | null; country: string }) {
  const [note, setNote] = useState('');
  const most = (FULL * GAMES.length).toLocaleString('en-IN');
  const text = [`Sample: ${BRAND}. ${country} 🇯🇵`, 'The Daily Five', '', ...GAMES.map((g) => `${g.name}: ${points(g.id)}`), '', `Expedition: ${total} / ${most}`, 'Can you beat my expedition?', `${LINK}?demo#/expedition`].join('\n');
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
    <Page tab="Home" className="expedition">
      <section className="reveal">
        <h1 className="font-serif text-[clamp(31px,9vw,54px)] leading-tight font-bold">Expedition complete!</h1>
        <p className="font-serif text-[clamp(18px,5vw,24px)]">The Daily Five in {country}</p>
        <div className="wide-stamp lands-wide">
          <img src={art('jp-wide')} alt={`Expedition stamp of ${country}`} />
          <b>{country}</b>
          <em>Daily expedition</em>
        </div>
      </section>
      <div className="reveal-side">
        <p className="reveal-score">
          <strong>{total}</strong> / {most} points
        </p>
        <p className="text-center text-[17px]">Sample ranking: you beat {Math.min(97, Math.round((total / (FULL * GAMES.length)) * 100))}% of today’s travellers.</p>
        <ul className="reveal-games">
          {GAMES.map((g) => (
            <li key={g.id}>
              <img src={art(g.id)} alt="" />
              <b>{points(g.id)}</b>
              <span>{g.name}</span>
            </li>
          ))}
        </ul>
        <Button onClick={share}>Share expedition</Button>
        <p role="status" className="text-center text-[16px] font-semibold text-teal empty:hidden">
          {note}
        </p>
        <TextLink href="#/expedition">Back to the postcard</TextLink>
      </div>
    </Page>
  );
}
