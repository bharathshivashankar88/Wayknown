import type { Board } from '../lib/game';
import { STAGES } from '../lib/stages';

const pct = (n: number, of: number) => (of > 0 ? Math.round((100 * n) / of) : 0);

/** The one-line verdict on how this player did against everyone today. */
export function verdict(board: Board): { title: string; detail: string } | null {
  const me = board.me;
  if (!me) return null;
  const stage = STAGES[me.stage]?.name ?? 'Newcomer';
  if (board.players <= 1 || me.beat_pct === null) {
    return { title: 'You’re the first to finish today', detail: `You reached ${stage} with ${me.points} points. Everyone after you is chasing your score.` };
  }
  const title = me.rank === 1 ? 'You’re top of today’s board' : `You beat ${me.beat_pct}% of travellers today`;
  return { title, detail: `Rank ${me.rank.toLocaleString('en-IN')} of ${board.players.toLocaleString('en-IN')}. You reached ${stage} with ${me.points} points.` };
}

/** How far today's travellers got up the trail, with this player's place when they've finished. */
export function TodayBoard({ board, country }: { board: Board | null; country: string }) {
  const players = board?.players ?? 0;
  const mine = board?.me?.stage;
  const v = board ? verdict(board) : null;

  return (
    <section aria-labelledby="board-title" className="rounded-[28px] bg-stamp px-5 pt-5 pb-6 shadow-[0_1px_0_var(--color-paper-deep),0_12px_32px_-18px_rgba(23,46,60,0.35)]">
      <h2 id="board-title" className="display text-[24px] leading-tight text-ink">
        Today’s travellers
      </h2>

      {players === 0 ? (
        <p className="mt-2 text-[15px] leading-[1.5] text-ink-soft">
          No one has finished {country} yet today. Your answers set the bar for everyone after you.
        </p>
      ) : (
        <>
          <p className="mt-1 text-[15px] text-ink-soft">
            {players.toLocaleString('en-IN')} {players === 1 ? 'traveller has' : 'travellers have'} finished {country} today.
          </p>

          {v && (
            <div className="mt-4 rounded-2xl bg-paper px-4 py-3">
              <p className="display text-[21px] leading-snug text-ink">{v.title}</p>
              <p className="mt-1 text-[14px] leading-[1.45] text-ink-soft">{v.detail}</p>
            </div>
          )}

          <ol className="mt-4 flex flex-col-reverse gap-2.5" aria-label="How far travellers got today">
            {STAGES.slice(1).map((s, i) => {
              const stage = i + 1;
              const n = board?.reached?.[stage] ?? 0;
              const share = pct(n, players);
              const you = mine === stage;
              return (
                <li key={s.name} className="grid grid-cols-[88px_1fr_44px] items-center gap-3">
                  <span className={`text-[14px] ${you ? 'font-bold text-ink' : 'text-ink-soft'}`}>{s.name}</span>
                  <span className="relative h-3 overflow-hidden rounded-full bg-paper-deep">
                    <span
                      className={`absolute inset-y-0 left-0 rounded-full ${you ? 'bg-coral' : 'bg-lagoon'}`}
                      style={{ width: `${Math.max(share, n > 0 ? 4 : 0)}%` }}
                    />
                  </span>
                  <span className={`text-right text-[14px] tabular-nums ${you ? 'font-bold text-coral-deep' : 'text-ink-soft'}`}>
                    {share}%
                  </span>
                  {you && <span className="sr-only">You reached this stage</span>}
                </li>
              );
            })}
          </ol>
          <p className="mt-2 text-[13px] text-ink-soft">Share of today’s travellers who reached each stage or beyond.</p>

          {board?.rarest && (
            <p className="mt-4 flex items-start gap-2.5 text-[15px] leading-[1.45] text-ink">
              <svg viewBox="0 0 40 40" aria-hidden="true" className="mt-0.5 size-5 shrink-0">
                <path d="M20 2 C21.5 13 27 18.5 38 20 C27 21.5 21.5 27 20 38 C18.5 27 13 21.5 2 20 C13 18.5 18.5 13 20 2 Z" fill="var(--color-sun)" />
              </svg>
              <span>
                Rarest answer today: <strong className="font-semibold">{board.rarest.answer}</strong>, named by{' '}
                {board.rarest.players === 1 ? 'just one traveller' : `${board.rarest.players} travellers`}.
              </span>
            </p>
          )}

          {!board?.me && <p className="mt-4 text-[15px] font-semibold text-lagoon-deep">Finish today’s journey to see your rank.</p>}
        </>
      )}
    </section>
  );
}
