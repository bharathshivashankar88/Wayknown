import { useEffect, useState } from 'react';

import { Countdown } from '../components/Countdown';
import { Face, Marks } from '../components/Traveller';
import { ButtonLink, Heading, Page, Switch } from '../components/ui';
import { getRankings, type RankBoard, type RankRow, type Rankings } from '../lib/api';
import { LEVELS } from '../lib/countries';
import { count } from '../games/games';

const LAUREL = `${import.meta.env.BASE_URL}art/ornament/laurel-`;
const nth = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;

/** One table: place, traveller, stamps, points. The player's own row is always on it. */
export function Ranking({ board, country, finished }: { board: RankBoard; country: string; finished: boolean }) {
  const [data, setData] = useState<Rankings | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let gone = false;
    getRankings(board)
      .then((r) => !gone && setData(r))
      .catch(() => !gone && setFailed(true));
    return () => {
      gone = true;
    };
  }, [board]);

  const about = { friends: 'Every Rare Finds point since Monday.', today: `Rare Finds in ${country}, today.`, week: 'Your best two days of Rare Finds since Monday.', world: 'Your best Rare Finds score in each country, added up.' }[board];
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
          { href: '#/ranking', name: 'Today', on: board === 'today' },
          { href: '#/ranking/week', name: 'Week', on: board === 'week' },
          { href: '#/ranking/world', name: 'World', on: board === 'world' },
          { href: '#/ranking/friends', name: 'Friends', on: board === 'friends' },
        ]}
      />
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
                  <th scope="col">Stamps</th>
                  <th scope="col">Points</th>
                </tr>
              </thead>
              <tbody>
                {data.top.map((r, i) => (
                  <Row key={`${r.code}-${i}`} row={r} most={most} world={board === 'world'} />
                ))}
                {outside && (
                  <>
                    <tr aria-hidden="true" className="gap">
                      <td colSpan={4}>…</td>
                    </tr>
                    <Row row={outside} most={most} world={board === 'world'} />
                  </>
                )}
              </tbody>
            </table>
          )}
          {data.top.length > 0 && (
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
            <ButtonLink href={finished ? '#/share' : '#/play'}>{finished ? 'Dare a friend' : 'Play Rare Finds today'}</ButtonLink>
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

function Row({ row, most, world }: { row: RankRow; most: number; world: boolean }) {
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
        <b>{total}</b>
        <span className="sr-only">{held && `: ${held}`}</span>
        <span aria-hidden="true" className="levels">
          {stamps.map((n, i) => n > 0 && <i key={i} style={{ flexGrow: n, background: LEVELS[i].colour }} />)}
        </span>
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
