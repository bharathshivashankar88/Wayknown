import { useEffect, useState } from 'react';

import { ButtonLink } from '../components/ui';
import type { Explore, GameId } from '../lib/api';
import { calm } from '../lib/seen';
import { homeOf, hrefOf, land, nameOf, open, ready, wayScore, whole } from './games';

/** How a country stood when a game was opened: its Way Score, and whether this game had been played before. */
export type Stood = { score: number; ever: boolean };
export const stood = (all: Explore | null, iso: string, game: GameId): Stood | null => {
  const games = all && land(all, iso)?.games;
  return games ? { score: wayScore(games), ever: !!games.find((g) => g.game === game)?.ever } : null;
};
/** The games with this one counted in, whether or not the server's list has caught up. */
const withThis = (all: Explore, iso: string, game: GameId, got: number) =>
  land(all, iso)!.games.map((g) => (g.game === game ? { ...g, state: 'done' as const, ever: true, best: Math.max(g.best ?? 0, got) } : g));

type Props = { iso: string; all: Explore; game: GameId; got: number; was: Stood | null };

/** What a finished game did for the country's Way Score, and how far there is to go. */
export function Rise({ iso, all, game, got, was }: Props) {
  const games = withThis(all, iso, game, got);
  const [from] = useState(was?.score ?? 0);
  const to = wayScore(games);
  const [at, setAt] = useState(calm() ? to : from);
  useEffect(() => {
    if (calm()) return;
    let frame = 0;
    const start = performance.now() + 500;
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / 900));
      setAt(from + (to - from) * (1 - (1 - t) ** 3));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [from, to]);
  const up = Math.round((to - from) * 10) / 10;
  return (
    <section className="rise" aria-label={`Way Score in ${land(all, iso)!.country}: ${to}%`}>
      <p aria-hidden="true">
        <span>Way Score</span>
        {up > 0 && <em>+{up}</em>}
        <b>{Math.round(at * 10) / 10}%</b>
      </p>
      <div aria-hidden="true">
        <i style={{ width: `${at}%` }} />
      </div>
      <small>{toGo(games)}</small>
    </section>
  );
}

/** "3 of 5 games played, 2 to go" */
export function toGo(games: { state: string; ever: boolean }[]) {
  const there = games.filter((g) => g.state !== 'soon');
  const n = there.filter((g) => g.ever).length;
  return n === there.length ? `All ${n} games played` : `${n} of ${there.length} games played, ${there.length - n} to go`;
}

/** The one thing to do after a game: the stamp just earned, or the next game. */
export function Onward({ iso, all, game, got, was }: Props) {
  const games = withThis(all, iso, game, got);
  const done = whole(games);
  const next = open(games).find((g) => g.game !== game && ready(g));
  if (done && !was?.ever) return <ButtonLink href={`${homeOf(iso, all)}/stamp`}>Reveal your Expedition stamp</ButtonLink>;
  if (next) return <ButtonLink href={hrefOf(iso, next.game, all)}>Next: {nameOf(next.game)}</ButtonLink>;
  const onward = all.countries.find((c) => c.country_iso !== iso && c.games.some(ready));
  return onward ? <ButtonLink href={homeOf(onward.country_iso, all)}>Next stop: {onward.country}</ButtonLink> : <ButtonLink href="#/passport">See your passport</ButtonLink>;
}
