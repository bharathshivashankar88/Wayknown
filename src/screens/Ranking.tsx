import { useEffect, useState } from 'react';

import { ButtonLink, Page, Rule, Switch } from '../components/ui';
import { getRankings, newName, type RankBoard, type RankRow, type Rankings } from '../lib/api';

export function Ranking({ board, country }: { board: RankBoard; country: string }) {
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

  const outside = data?.me && !data.top.some((r) => r.me) ? data.me : null;

  return (
    <Page tab="Ranking">
      <div className="mx-auto w-full max-w-[620px]">
        <Rule as="h1" className="mb-4 font-serif text-[27px]">
          Ranking
        </Rule>
        <Switch
          options={[
            { href: '#/ranking', name: 'Today', on: board === 'today' },
            { href: '#/ranking/week', name: 'This week', on: board === 'week' },
            { href: '#/ranking/world', name: 'World', on: board === 'world' },
          ]}
        />
        <p className="mb-4 text-center text-[16px] text-navy-soft">
          {board === 'today' ? `Points for exploring ${country} today.` : board === 'week' ? 'Your best two days, added up. Starts again every Monday.' : 'Your best day in every country, added up.'}
        </p>

        {failed ? (
          <p className="text-center text-[17px]">The ranking didn’t load. Check your connection and reload.</p>
        ) : !data ? (
          <p role="status" className="py-10 text-center text-[17px] text-navy-soft">
            Counting stamps…
          </p>
        ) : (
          <>
            {data.top.length === 0 ? (
              <p className="py-6 text-center text-[18px]">No one has finished yet. Be the first on the board.</p>
            ) : (
              <ol className="flex flex-col gap-2">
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
              </ol>
            )}
            {!data.me && board !== 'world' && (
              <ButtonLink href="#/play" className="mt-5">
                Play today
              </ButtonLink>
            )}
            <div className="mt-6 flex items-center justify-between gap-4 border-t border-line pt-4">
              <p className="text-[16px]">
                You travel as <strong className="block text-[18px]">{data.name}</strong>
              </p>
              <button type="button" onClick={rename} disabled={naming} className="min-h-11 shrink-0 rounded-full border-2 border-navy px-4 text-[15px] font-bold disabled:opacity-50">
                {naming ? 'Choosing…' : 'Another name'}
              </button>
            </div>
          </>
        )}
      </div>
    </Page>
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
