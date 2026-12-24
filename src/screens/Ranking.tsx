import { useEffect, useState } from 'react';

import { ButtonLink, Page, Switch } from '../components/ui';
import { getDayResult, getRankings, newName, type RankBoard, type RankRow, type Rankings } from '../lib/api';
import { countryArt } from '../lib/countries';
import { drawStamp } from '../lib/postcard';

export function Ranking({ board, country, iso, explored }: { board: RankBoard; country: string; iso: string; explored?: number[] }) {
  const [data, setData] = useState<Rankings | null>(null);
  const [failed, setFailed] = useState(false);
  const [naming, setNaming] = useState(false);

  useEffect(() => {
    let gone = false;
    getRankings(board)
      .then((r) => !gone && setData(r))
      .catch(() => !gone && setFailed(true));
    return () => {
      gone = true;
    };
  }, [board]);

  async function rename() {
    setNaming(true);
    try {
      await newName();
      setData(await getRankings(board));
    } catch {
      setFailed(true);
    } finally {
      setNaming(false);
    }
  }

  const art = countryArt(iso)!;
  const podium = data?.top.slice(0, 3) ?? [];
  const rest = data?.top.slice(3) ?? [];
  const outside = data?.me && !data.top.some((r) => r.me) ? data.me : null;
  const about = { today: `Points for exploring ${country} today`, week: 'Your best two days, starting again every Monday', world: 'Your best day in every country, added up' }[board];

  return (
    <Page tab="Ranking">
      <h1 className="sr-only">Ranking</h1>
      <Switch
        options={[
          { href: '#/ranking', name: 'Today', on: board === 'today' },
          { href: '#/ranking/week', name: 'This week', on: board === 'week' },
          { href: '#/ranking/world', name: 'World', on: board === 'world' },
        ]}
      />
      <div className="ranking">
        <section aria-label="Players">
          <p className="mb-3 text-center text-[16px] text-navy-soft">{about}</p>
          {failed ? (
            <p className="text-center text-[17px]">The ranking didn’t load. Check your connection and reload.</p>
          ) : !data ? (
            <p role="status" className="py-10 text-center text-[17px] text-navy-soft">
              Counting stamps…
            </p>
          ) : (
            <>
              <Podium rows={podium} picture={art.colour} />
              <ol start={4} className="mt-4 flex flex-col gap-2">
                {rest.map((r, i) => (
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
              </ol>
            </>
          )}
        </section>
        {data && <Mine data={data} explored={explored?.join() ?? ''} iso={iso} country={country} onRename={rename} naming={naming} />}
      </div>
    </Page>
  );
}

/** The top three on plinths cut from the country's own picture. Empty places are invitations. */
function Podium({ rows, picture }: { rows: RankRow[]; picture: string }) {
  return (
    <ol className="podium">
      {[1, 0, 2].map((n) => {
        const r = rows[n];
        return (
          <li key={n} value={n + 1} className="flex min-w-0 flex-col items-center justify-end" style={{ order: [1, 0, 2].indexOf(n) }}>
            <p className={`w-full px-1 text-center text-[clamp(15px,4.2vw,20px)] leading-tight font-bold ${r ? '' : 'text-navy-soft'}`}>
              {r ? r.name : 'Could be you'}
              {r?.me && <span className="block text-[14px] font-semibold text-red">That’s you</span>}
            </p>
            {r && (
              <p className="mt-0.5 mb-2 text-[15px] tabular-nums">
                <strong className="text-[19px]">{r.points}</strong> points
              </p>
            )}
            <div className="plinth perforated" style={{ height: `${[100, 74, 54][n]}%`, animationDelay: `${[260, 130, 0][n]}ms` }}>
              <div className={`grid size-full place-items-start justify-center pt-[9%] ${r ? '' : 'opacity-30'}`} style={{ background: `url(${picture}) ${[46, 4, 98][n]}% ${[72, 26, 88][n]}% / 330%` }}>
                <span className="grid size-[clamp(44px,13vw,64px)] place-items-center rounded-full border-[3px] bg-page font-serif text-[clamp(22px,6vw,32px)] font-bold" style={{ borderColor: MEDALS[n], color: MEDALS[n] }}>
                  {n + 1}
                </span>
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** The player's own side: today's stamp with its rank, how close the next place is, and what's coming. */
function Mine({ data, explored, iso, country, onRename, naming }: { data: Rankings; explored: string; iso: string; country: string; onRename: () => void; naming: boolean }) {
  const [card, setCard] = useState('');
  useEffect(() => {
    let url = '';
    let gone = false;
    getDayResult(true)
      .then((r) => (r && !gone ? drawStamp(countryArt(iso)!, r, explored.split(',').filter(Boolean).map(Number)) : null))
      .then((blob) => {
        if (!blob || gone) return;
        url = URL.createObjectURL(blob);
        setCard(url);
      })
      .catch(() => {});
    return () => {
      gone = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [iso, explored, data.name]);

  const above = data.me && data.top.filter((r) => r.points > data.me!.points).at(-1);
  return (
    <aside aria-label="You" className="mine">
      {card ? (
        <a href="#/share" className="turns block w-[min(66%,250px)] shrink-0 drop-shadow-[0_6px_14px_rgba(70,45,10,0.25)] min-[860px]:w-[min(100%,300px)]">
          <img src={card} alt={`Your stamp from ${country} today, with your rank. Open to share.`} className="aspect-[4/5] w-full rounded-lg" />
        </a>
      ) : (
        <img src={countryArt(iso)!.stamps[0].src} alt="" className="unearned h-[210px] w-auto -rotate-3" />
      )}
      <div className="w-full text-center">
        <p className="font-serif text-[23px] leading-tight font-bold">
          {!data.me ? 'Your place is waiting' : above ? `${above.points - data.me.points + 1} more points to pass ${above.name}` : data.players > 1 ? 'You’re in the lead' : 'You’re first on the board'}
        </p>
        <Next country={country} />
        <ButtonLink href={card ? '#/share' : '#/play'} className="mt-3">
          {card ? 'Share your stamp' : 'Play today'}
        </ButtonLink>
        <p className="mt-3 text-[16px]">
          You travel as <strong>{data.name}</strong>
        </p>
        <button type="button" onClick={onRename} disabled={naming} className="min-h-11 px-3 text-[15px] font-semibold text-teal underline underline-offset-4 disabled:opacity-50">
          {naming ? 'Choosing…' : 'Get another name'}
        </button>
      </div>
    </aside>
  );
}

/** Time left until midnight in India, when the next questions open. */
function Next({ country }: { country: string }) {
  const left = () => {
    const day = 86_400_000;
    const india = Date.now() + 5.5 * 3_600_000;
    return Math.ceil((day - (india % day)) / 60_000);
  };
  const [min, setMin] = useState(left);
  useEffect(() => {
    const t = setInterval(() => setMin(left()), 20_000);
    return () => clearInterval(t);
  }, []);
  const h = Math.floor(min / 60);
  return (
    <p className="mt-1 text-[16px] text-navy-soft">
      {country} closes in{' '}
      <span className="font-semibold tabular-nums">
        {h > 0 && `${h} h `}
        {min % 60} min
      </span>
      , then five new questions
    </p>
  );
}

const MEDALS = ['#c98b12', '#7d8790', '#a5602c'];

function Row({ row }: { row: RankRow }) {
  return (
    <li className={`flex items-center gap-3 rounded-xl border-2 px-3 py-2 ${row.me ? 'border-amber bg-stamp' : 'border-line bg-white'}`}>
      <span
        className="grid size-10 shrink-0 place-items-center rounded-full border-2 font-serif text-[18px] font-bold tabular-nums"
        style={{ borderColor: MEDALS[row.rank - 1] ?? 'transparent', color: row.rank <= 3 ? undefined : 'var(--color-navy-soft)' }}
      >
        {row.rank}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[18px] font-bold">
          {row.name}
          {row.me && <span className="font-semibold text-navy-soft"> (you)</span>}
        </span>
        {row.visited > 0 && (
          <span className="block text-[14px] text-navy-soft">
            Been to {row.visited} {row.visited === 1 ? 'country' : 'countries'}
          </span>
        )}
      </span>
      <span className="text-right text-[20px] font-bold tabular-nums">
        {row.points}
        <span className="block text-[13px] leading-none font-semibold text-navy-soft">points</span>
      </span>
    </li>
  );
}
