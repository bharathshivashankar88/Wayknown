import { useEffect, useState } from 'react';

import { Countdown } from '../components/Countdown';
import { Face, Marks, record } from '../components/Traveller';
import { ButtonLink, ClockIcon, Emblem, Heading, Page, Switch } from '../components/ui';
import { getRankings, type RankBoard, type RankRow, type Rankings } from '../lib/api';
import { countryArt } from '../lib/countries';

const LAUREL = `${import.meta.env.BASE_URL}art/ornament/laurel-`;
const RANK = { friends: 'Among friends', today: 'Today’s rank', week: 'This week’s rank', world: 'World rank' };

export function Ranking({ board, country, iso, finished }: { board: RankBoard; country: string; iso: string; finished: boolean }) {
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

  const outside = data?.me && !data.top.some((r) => r.me) ? data.me : null;
  const about = { friends: 'Every point since Monday.', today: `Points for exploring ${country} today.`, week: 'Your best two days, starting again every Monday.', world: 'Your best score in each country, added up.' }[board];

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
      <p className="mt-2 mb-3 text-center text-[16px] text-navy-soft">{about}</p>
      {failed ? (
        <p className="text-center text-[17px]">The ranking didn’t load. Check your connection and reload.</p>
      ) : !data ? (
        <p role="status" className="py-10 text-center text-[17px] text-navy-soft">
          Counting stamps…
        </p>
      ) : (
        <div className="ranking">
          <div className="ranking-you">
            <You data={data} board={board} />
            <a href="#/profile/edit" className="mx-auto inline-flex min-h-11 items-center px-3 text-[16px] font-semibold text-teal underline underline-offset-4">
              {data.chosen ? 'Edit your identity' : 'Use your own name'}
            </a>
          </div>
          <ol aria-label="Travellers" className="ranking-list">
            {data.top.map((r, i) => (
              <Row key={`${r.name}-${i}`} row={r} />
            ))}
            {outside && (
              <>
                <li aria-hidden="true" className="text-center leading-none text-navy-soft">
                  …
                </li>
                <Row row={{ ...outside, me: true }} />
              </>
            )}
            {board === 'friends' && data.players < 2 && (
              <li className="rounded-xl border-2 border-dashed border-teal/50 px-5 py-6 text-center">
                <p className="font-serif text-[22px] leading-tight font-bold">Travel is better together</p>
                <p className="mx-auto mt-1 mb-4 max-w-[300px] text-[16px]">Dare a friend. Once they’ve played, you’ll both appear here.</p>
                <ButtonLink href={finished ? '#/share' : '#/today'}>{finished ? 'Dare a friend' : `Explore ${country} first`}</ButtonLink>
              </li>
            )}
            {board === 'friends' && data.top.some((r) => r.me && r.instagram === null) && (
              <li className="text-center">
                <a href="#/profile/settings" className="inline-flex min-h-11 items-center text-[16px] font-semibold text-teal underline underline-offset-4">
                  Add your Instagram, so friends know it’s you
                </a>
              </li>
            )}
            {!data.top.length && <li className="py-4 text-center text-[17px] text-navy-soft">Nobody has set off yet. You could be first.</li>}
          </ol>
          {!(board === 'friends' && data.players < 2) && <Next iso={iso} country={country} finished={finished} />}
        </div>
      )}
    </Page>
  );
}

/** The player's own card: their animal as a golden stamp, their place, and who is just ahead. */
function You({ data, board }: { data: Rankings; board: RankBoard }) {
  const { me, name, crest } = data;
  const above = me && data.top.filter((r) => r.points > me.points).at(-1);
  return (
    <section aria-label="You" className="you">
      <div className="you-stamp perforated">
        <div>
          {me ? <Face who={me} /> : <Emblem crest={crest} />}
        </div>
      </div>
      <div className="you-words">
        {me ? (
          <>
            <p className="font-serif text-[clamp(38px,11vw,54px)] leading-none font-bold">#{me.rank}</p>
            <p className="font-serif text-[17px] italic">{RANK[board]}</p>
          </>
        ) : (
          <p className="font-serif text-[22px] leading-tight font-semibold italic">Your place is waiting</p>
        )}
        <hr />
        <p className="font-serif text-[clamp(19px,5.4vw,25px)] leading-tight font-bold">
          {name}
          {me && <Marks who={me} />}
        </p>
        <p className="text-[16px]">{me ? `${me.points} points` : 'Set off to join the board'}</p>
        {me && (
          <p className="mt-0.5 text-[14px] text-[#e9cf97]">
            {above ? `${above.points - me.points + 1} more to pass ${above.name}` : data.players > 1 ? 'You’re leading the way' : 'First on the board'}
          </p>
        )}
      </div>
    </section>
  );
}

function Row({ row }: { row: RankRow }) {
  return (
    <li className={`traveller ${row.me ? 'me' : ''}`}>
      <span className="traveller-rank">{row.rank <= 3 ? <img src={`${LAUREL}${row.rank}.webp`} alt={`${row.rank}`} /> : row.rank}</span>
      <Face who={row} />
      <span className="min-w-0 flex-1 leading-tight wrap-anywhere">
        <a href={row.me ? '#/profile' : `#/t/${row.code}`} className="row-link">
          {row.name}
        </a>
        <Marks who={row} />
        {row.me && <span className="you-tag">You</span>}
        {record(row) && <span className="block font-sans text-[14px] leading-snug font-medium text-navy-soft">{record(row)}</span>}
        {row.instagram && (
          <a href={`https://www.instagram.com/${row.instagram}/`} target="_blank" rel="noopener noreferrer" className="relative z-1 block truncate font-sans text-[15px] font-semibold text-teal underline-offset-4 hover:underline">
            @{row.instagram}
          </a>
        )}
      </span>
      <span className="traveller-points">
        {row.points}
        <span className="sr-only"> points</span>
      </span>
    </li>
  );
}

const Next = ({ iso, country, finished }: { iso: string; country: string; finished: boolean }) => (
  <section aria-label="Today’s journey" className="frame onward">
    <img src={countryArt(iso)!.stamps[0].small} alt="" className="onward-stamp" />
    <div className="text-center">
      <h2 className="font-serif text-[clamp(20px,5.7vw,27px)] leading-tight font-bold text-balance">{finished ? `You explored ${country}` : `Today’s journey: ${country}`}</h2>
      <ButtonLink href={finished ? '#/share' : '#/today'} className="mt-2 min-h-12! rounded-full! text-[20px]!">
        {finished ? 'Dare a friend' : 'Play today'}
      </ButtonLink>
      <p className="mt-1.5 flex items-center justify-center gap-1.5 text-[16px]">
        <ClockIcon />
        <span>
          {finished && 'Next in '}
          <Countdown short />
          {!finished && ' left'}
        </span>
      </p>
    </div>
  </section>
);
