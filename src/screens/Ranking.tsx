import { useEffect, useState } from 'react';

import { Countdown } from '../components/Countdown';
import { Face, Marks } from '../components/Traveller';
import { ButtonLink, Heading, Page, Switch } from '../components/ui';
import { getRankings, type GameId, type RankBoard, type RankRow, type Rankings } from '../lib/api';
import { LEVELS } from '../lib/countries';
import { art, count, nameOf } from '../games/games';

const LAUREL = `${import.meta.env.BASE_URL}art/ornament/laurel-`;
const nth = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;

/** Short enough for six in a row on a phone */
const TABS: { id: GameId | 'all'; name: string }[] = [{ id: 'all', name: 'Overall' }, { id: 'rare', name: 'Rare Finds' }, { id: 'pinpoint', name: 'Pinpoint' }, { id: 'where', name: 'Where' }, { id: 'table', name: 'Table' }, { id: 'time', name: 'Time' }];
const WHEN = { today: 'today', week: 'since Monday', world: 'so far', friends: 'since Monday' };

/** One table: place, traveller, stamps or games, points. For all five games together, or for one. The player's own row is always on it. */
export function Ranking({ board, game, country, iso, finished }: { board: RankBoard; game: GameId | 'all'; country: string; iso: string; finished: boolean }) {
  const [data, setData] = useState<Rankings | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let gone = false;
    getRankings(board, game)
      .then((r) => !gone && setData(r))
      .catch(() => !gone && setFailed(true));
    return () => {
      gone = true;
    };
  }, [board, game]);

  const to = (b: RankBoard, g: GameId | 'all') => `#/ranking/${b}${g === 'all' ? '' : `/${g}`}`;
  const name = game === 'all' ? '' : nameOf(game);
  const about = game === 'all' ? `Every point from all five games ${WHEN[board]}. Rare Finds counts double.` : `Every ${name.replace('?', '')} point ${WHEN[board]}${game === 'rare' ? ', counted double as in your saved points' : ''}.`;
  const stamped = game === 'all' || game === 'rare';
  const me = data?.me;
  const outside = me && !data.top.some((r) => r.me) ? { ...me, me: true } : null;
  const above = me && data.top.filter((r) => r.points > me.points).at(-1);
  const alone = board === 'friends' && !!data && data.players < 2;
  const most = data?.top[0]?.points || 1;

  return (
    <Page tab="Ranking">
      <Heading>Traveller rankings</Heading>
      <Switch
        options={[
          { href: to('today', game), name: 'Today', on: board === 'today' },
          { href: to('week', game), name: 'Week', on: board === 'week' },
          { href: to('world', game), name: 'All time', on: board === 'world' },
          { href: to('friends', game), name: 'Friends', on: board === 'friends' },
        ]}
      />
      <nav aria-label="Which game?" className="rank-games">
        {TABS.map((t) => (
          <a key={t.id} href={to(board, t.id)} aria-label={t.id === 'all' ? 'Overall, all five games' : nameOf(t.id)} aria-current={t.id === game ? 'true' : undefined}>
            {t.id === 'all' ? (
              <svg viewBox="0 0 48 34" aria-hidden="true">
                <path d="M15 4h18v9a9 9 0 0 1-18 0zM15 7H8c0 7 3 10 8 10M33 7h7c0 7-3 10-8 10M24 22v6M16 31h16" />
              </svg>
            ) : (
              <img src={art(t.id)} alt="" />
            )}
            {t.name}
          </a>
        ))}
      </nav>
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
              {me && !alone ? `You’re ${nth(me.rank)} of ${count(data.players)}` : alone ? 'Only you, so far' : data.players ? `${count(data.players)} ${data.players === 1 ? 'traveller' : 'travellers'} so far` : 'Nobody has set off yet'}
            </p>
            <p className="text-[16px] text-navy-soft">{above ? `${above.points - me!.points + 1} more points to pass ${above.name}` : me && data.players > 1 ? 'You’re leading the way' : about}</p>
          </div>
          {(data.top.length > 0 || outside) && (
            <table className="ranks">
              <caption className="sr-only">{about}</caption>
              <thead>
                <tr>
                  <th scope="col">
                    <span className="sr-only">Place</span>
                  </th>
                  <th scope="col">Traveller</th>
                  <th scope="col">{stamped ? 'Stamps' : 'Games'}</th>
                  <th scope="col">Points</th>
                </tr>
              </thead>
              <tbody>
                {data.top.map((r, i) => (
                  <Row key={`${r.code}-${i}`} row={r} most={most} world={board === 'world'} stamped={stamped} />
                ))}
                {outside && (
                  <>
                    <tr aria-hidden="true" className="gap">
                      <td colSpan={4}>…</td>
                    </tr>
                    <Row row={outside} most={most} world={board === 'world'} stamped={stamped} />
                  </>
                )}
              </tbody>
            </table>
          )}
          {stamped && data.top.length > 0 && (
            <ul aria-label="What the stamp colours mean" className="legend">
              {LEVELS.map((l) => (
                <li key={l.name}>
                  <i style={{ background: l.colour }} />
                  {l.name}
                </li>
              ))}
            </ul>
          )}
          {(above || (me && data.players > 1)) && <p className="text-center text-[15px] text-navy-soft">{about}</p>}
          <div className="board-go">
            {finished && (stamped || alone) ? (
              <ButtonLink href="#/share">Dare a friend</ButtonLink>
            ) : (
              <ButtonLink href={game === 'all' ? '#/today' : game === 'rare' ? '#/play' : `#/c/${iso}/${game}`}>{game === 'all' ? `Play in ${country}` : `Play ${name}`}</ButtonLink>
            )}
            <p className="mt-1.5 text-center text-[16px] text-navy-soft">
              {alone && finished ? (
                'Once they’ve played, you’ll both appear here.'
              ) : (
                <>
                  {finished && 'Next country in '}
                  <Countdown short />
                  {!finished && ` left in ${country}`}
                </>
              )}
            </p>
          </div>
          {board === 'friends' && data.top.some((r) => r.me && r.instagram === null) && (
            <a href="#/profile/settings" className="mx-auto inline-flex min-h-11 items-center text-[16px] font-semibold text-teal underline underline-offset-4">
              Add your Instagram, so friends know it’s you
            </a>
          )}
        </div>
      )}
    </Page>
  );
}

function Row({ row, most, world, stamped }: { row: RankRow; most: number; world: boolean; stamped: boolean }) {
  const stamps = row.stamps ?? [];
  const total = stamps.reduce((a, b) => a + b, 0);
  const held = stamps.flatMap((n, i) => (n ? [`${n} ${LEVELS[i].name}`] : [])).join(', ');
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
            {world && (
              <small>
                {row.countries} {row.countries === 1 ? 'country' : 'countries'}
              </small>
            )}
            {row.instagram && (
              <a href={`https://www.instagram.com/${row.instagram}/`} target="_blank" rel="noopener noreferrer" className="relative z-1 block truncate font-sans text-[15px] font-semibold text-teal underline-offset-4 hover:underline">
                @{row.instagram}
              </a>
            )}
          </span>
        </span>
      </th>
      <td className="stamps">
        <b>{stamped ? total : row.games}</b>
        {stamped && (
          <>
            <span className="sr-only">{held && `: ${held}`}</span>
            <span aria-hidden="true" className="levels">
              {stamps.map((n, i) => n > 0 && <i key={i} style={{ flexGrow: n, background: LEVELS[i].colour }} />)}
            </span>
          </>
        )}
      </td>
      <td className="points">
        <b>{count(row.points)}</b>
        <span aria-hidden="true" className="bar">
          <i style={{ width: `${(row.points / most) * 100}%` }} />
        </span>
      </td>
    </tr>
  );
}
