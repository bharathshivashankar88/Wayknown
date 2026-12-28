import { useEffect, useState } from 'react';

import { Face, Marks } from '../components/Traveller';
import { ButtonLink, Heading, Page, Switch } from '../components/ui';
import { getRankings, type GameId, type RankBoard, type RankRow, type Rankings } from '../lib/api';
import { countryArt, playable } from '../lib/countries';
import { count, GAMES, nameOf } from '../games/games';

const LAUREL = `${import.meta.env.BASE_URL}art/ornament/laurel-`;
const nth = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;

const LANDS = [...playable].sort((a, b) => a.art.name.localeCompare(b.art.name));
const WHEN = { today: 'today', week: 'since Monday', world: 'so far', friends: 'since Monday' };

/** Ten names, their places and points, for all games together or for one, everywhere or in one country. The player's own row is always there. */
export function Ranking({ board, game, at, today, finished }: { board: RankBoard; game: GameId | 'all'; /** one country, or everywhere */ at: string | null; /** today’s country */ today: string; finished: boolean }) {
  const [data, setData] = useState<Rankings | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let gone = false;
    getRankings(board, game, at)
      .then((r) => !gone && setData(r))
      .catch(() => !gone && setFailed(true));
    return () => {
      gone = true;
    };
  }, [board, game, at]);

  const to = (b: RankBoard, g: GameId | 'all' = game, iso = at) => `#/ranking/${b}${iso ? `/${g}/${iso}` : g === 'all' ? '' : `/${g}`}`;
  const iso = at ?? today;
  const country = countryArt(iso)!.name;
  const name = game === 'all' ? '' : nameOf(game);
  const about = game === 'all' ? `Every point from all games ${at ? `in ${country} ` : ''}${WHEN[board]}. Rare Finds counts double.` : `Every ${name.replace('?', '')} point ${at ? `in ${country} ` : ''}${WHEN[board]}${game === 'rare' ? ', counted double as in your saved points' : ''}.`;
  const me = data?.me;
  const top = data?.top.slice(0, 10) ?? [];
  const outside = me && !top.some((r) => r.me) ? { ...me, me: true } : null;
  const above = me && data.top.filter((r) => r.points > me.points).at(-1);
  const alone = board === 'friends' && !!data && data.players < 2;

  return (
    <Page tab="Ranking">
      <Heading>Ranking</Heading>
      <Switch
        options={[
          { href: to('today'), name: 'Today', on: board === 'today' },
          { href: to('week'), name: 'Week', on: board === 'week' },
          { href: to('world'), name: 'All time', on: board === 'world' },
          { href: to('friends'), name: 'Friends', on: board === 'friends' },
        ]}
      />
      <div className="rank-pick">
        <select aria-label="Which country?" value={at ?? ''} onChange={(e) => (location.hash = to(board, game, e.target.value || null).slice(1))}>
          <option value="">All countries</option>
          {LANDS.map((c) => (
            <option key={c.iso} value={c.iso}>
              {c.art.name}
            </option>
          ))}
        </select>
        <select aria-label="Which game?" value={game} onChange={(e) => (location.hash = to(board, e.target.value as GameId | 'all').slice(1))}>
          <option value="all">All games</option>
          {GAMES.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
      </div>
      {failed ? (
        <p className="mt-4 text-center text-[17px]">The ranking didn’t load. Check your connection and reload.</p>
      ) : !data ? (
        <p role="status" className="py-10 text-center text-[17px] text-navy-soft">
          Counting stamps…
        </p>
      ) : (
        <div className="board">
          <div className="board-top">
            <p className="font-serif text-[clamp(20px,5.7vw,26px)] leading-tight font-bold">
              {me && !alone ? `You’re ${nth(me.rank)} of ${count(data.players)}${at ? ` in ${country}` : ''}` : alone ? 'Only you, so far' : data.players ? `${count(data.players)} ${data.players === 1 ? 'traveller' : 'travellers'} so far` : at ? `Nobody has played in ${country}${board === 'world' ? '' : board === 'today' ? ' today' : ' this week'} yet` : 'Nobody has set off yet'}
            </p>
            {me && data.players > 1 && <p className="text-[16px] text-navy-soft">{above ? `${count(above.points - me.points + 1)} more points to pass ${above.name}` : 'You’re leading the way'}</p>}
          </div>
          {(top.length > 0 || outside) && (
            <table className="ranks">
              <caption className="sr-only">{about}</caption>
              <thead className="sr-only">
                <tr>
                  <th scope="col">Place</th>
                  <th scope="col">Traveller</th>
                  <th scope="col">Points</th>
                </tr>
              </thead>
              <tbody>
                {top.map((r, i) => (
                  <Row key={`${r.code}-${i}`} row={r} />
                ))}
                {outside && (
                  <>
                    <tr aria-hidden="true" className="gap">
                      <td colSpan={3}>…</td>
                    </tr>
                    <Row row={outside} />
                  </>
                )}
              </tbody>
            </table>
          )}
          {(!me || alone) && (
            <div className="board-go">
              {alone && finished ? <ButtonLink href="#/share">Dare a friend</ButtonLink> : <ButtonLink href={at ? (at === today ? '#/today' : `#/c/${at}`) : game === 'all' ? '#/today' : game === 'rare' ? '#/play' : `#/c/${iso}/${game}`}>Play in {country}</ButtonLink>}
            </div>
          )}
        </div>
      )}
    </Page>
  );
}

function Row({ row }: { row: RankRow }) {
  return (
    <tr className={row.me ? 'me' : ''}>
      <td className="place">{row.rank <= 3 ? <img src={`${LAUREL}${row.rank}.webp`} alt={`${row.rank}`} /> : row.rank}</td>
      <th scope="row">
        <span className="who">
          <Face who={row} />
          <span className="min-w-0 leading-tight wrap-anywhere">
            <a href={row.me ? '#/profile' : `#/t/${row.code}`} className="row-link">
              {row.name}
            </a>
            <Marks who={row} />
            {row.me && <span className="you-tag">You</span>}
            {row.instagram && (
              <a href={`https://www.instagram.com/${row.instagram}/`} target="_blank" rel="noopener noreferrer" className="relative z-1 block truncate font-sans text-[15px] font-semibold text-red underline-offset-4 hover:underline">
                @{row.instagram}
              </a>
            )}
          </span>
        </span>
      </th>
      <td className="points">
        <b>{count(row.points)}</b>
      </td>
    </tr>
  );
}
