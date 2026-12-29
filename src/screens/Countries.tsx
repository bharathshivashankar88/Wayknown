import { useMemo, useState } from 'react';

import { Back, Heading, Page } from '../components/ui';
import { homeOf, land, open, ready, whole } from '../games/games';
import type { Explore } from '../lib/api';
import { playable } from '../lib/countries';

const plain = (t: string) => t.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

/** Every open country as the stamp the owner painted for it. The little squares are its games, in colour once played. */
export function Countries({ all }: { all: Explore | null }) {
  const [find, setFind] = useState('');
  const lands = useMemo(
    () =>
      all
        ? playable
            .flatMap(({ iso, art }) => {
              const l = land(all, iso);
              return l ? [{ iso, art, games: l.games }] : [];
            })
            .sort((a, b) => a.art.name.localeCompare(b.art.name))
        : [],
    [all],
  );
  const some = lands.filter((l) => plain(l.art.name).includes(plain(find.trim())));
  return (
    <Page tab="Home">
      <Back href="#/">Home</Back>
      <div className="atlas">
        <Heading>All countries</Heading>
        <input type="search" aria-label="Find a country" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find a country" autoComplete="off" />
        {!all && (
          <p role="status" className="text-center text-[17px] text-navy-soft">
            Opening the atlas…
          </p>
        )}
        <ul>
          {some.map(({ iso, art, games }) => {
            const there = open(games);
            return (
              <li key={iso}>
                <a href={homeOf(iso, all!)}>
                  <span className="lands-stamp">
                    <img src={art.thumb} alt="" loading="lazy" width="360" height="321" />
                    {whole(games) && <Postmark />}
                  </span>
                  <span className="min-w-0 text-center">
                    <b>{art.name}</b>
                    <span role="img" aria-label={there.some(ready) ? `${there.filter((g) => g.ever).length} of ${there.length} games finished` : 'All played for today'} className="pips">
                      {there.map((g) => (
                        <i key={g.game} data-on={g.ever} />
                      ))}
                    </span>
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
        {all && !some.length && (
          <p role="status" className="text-center text-[17px]">
            No country by that name is open yet.
          </p>
        )}
      </div>
    </Page>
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
