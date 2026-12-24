import { useEffect, useState } from 'react';

import { Poster } from '../components/Poster';
import { StampSet } from '../components/StampSet';
import { TodayBoard, verdict } from '../components/TodayBoard';
import { Wordmark } from '../components/Wordmark';
import type { Board } from '../lib/game';
import { mapFor, PIECES } from '../lib/maps';
import { FALLBACK_TODAY, getToday, type Today } from '../lib/today';

const BUTTON =
  'flex min-h-15 w-full max-w-[360px] items-center justify-center rounded-full bg-ink px-6 text-[20px] font-bold text-paper shadow-[0_4px_0_var(--color-dusk)] transition-transform duration-100 active:translate-y-[3px] active:shadow-none';

/** One look: the closed map, "Unfold Japan", one button. The ranking and stamps wait below. */
export function Home({ onOpen }: { onOpen: (country: string) => void }) {
  const [today, setToday] = useState<Today>(FALLBACK_TODAY);
  const [board, setBoard] = useState<Board | null>(null);
  const [practiceUrl] = useState(() => `#/play?practice=${Date.now()}`);

  useEffect(() => {
    getToday()
      .then(({ today, board }) => {
        setToday(today);
        setBoard(board);
      })
      .catch(() => {});
  }, []);

  const country = today.country_name;
  const art = mapFor(today.country_iso);
  const perRound = Math.round(today.seconds / Math.max(1, today.rounds));
  const me = today.status === 'finished' ? (board?.me ?? null) : null;
  const earned = me && me.pieces > 0 ? me.stage : null;
  const v = me && board ? verdict(board) : null;

  return (
    <main>
      <h1 className="sr-only">Unfold {country}</h1>
      <Poster
        country={country}
        title={
          earned !== null && art ? (
            <img
              src={art.stamps[earned].src}
              alt={`Your ${art.stamps[earned].name} stamp of ${country}`}
              className="h-[calc(var(--sun)*0.8)] w-auto -rotate-3 drop-shadow-[0_16px_18px_rgba(23,46,60,0.45)]"
              style={{ aspectRatio: '720 / 760' }}
            />
          ) : undefined
        }
      >
        <div className="absolute inset-x-0 top-0 mx-auto flex h-16 max-w-[1040px] items-center justify-center">
          <Wordmark />
        </div>
        <div className="flex w-full flex-1 flex-col items-center px-6 pb-[max(20px,env(safe-area-inset-bottom))] text-center">
          <p className="mt-[clamp(16px,3.4dvh,32px)] mb-[clamp(16px,3dvh,28px)] max-w-[30ch] text-balance text-[clamp(18px,2.5dvh,21px)] leading-[1.4] font-medium text-ink">
            {me
              ? `You unfolded ${me.pieces} of ${PIECES} pieces of ${country}.${v ? ` ${v.title}.` : ''}`
              : `Name what you know. Watch ${country} open up. ${today.rounds} rounds, ${perRound} seconds each, one stamp to earn.`}
          </p>
          <a href="#/play" onClick={() => !me && onOpen(country)} className={BUTTON}>
            {me ? 'See my stamp' : today.status === 'in_progress' ? 'Carry on' : 'Open the map'}
          </a>
          {me && (
            <a href={practiceUrl} onClick={() => onOpen(country)} className="mt-2 flex min-h-11 items-center text-[17px] font-semibold text-lagoon-deep">
              Play again for practice
            </a>
          )}
          <a href="#today" onClick={scrollToToday} className="mt-auto flex min-h-11 items-center gap-2 pt-3 text-[15px] font-medium text-ink-soft">
            Today’s ranking and stamps
            <svg width="12" height="8" viewBox="0 0 12 8" aria-hidden="true">
              <path d="M1 1.5 L6 6.5 L11 1.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </a>
        </div>
      </Poster>

      <div id="today" className="mx-auto grid max-w-[1000px] items-start gap-12 px-5 py-12 min-[900px]:grid-cols-2">
        <TodayBoard board={board} country={country} />
        {art && <StampSet art={art} country={country} earned={earned} />}
      </div>
    </main>
  );
}

/** The app routes by hash, so scroll to the section without changing the address. */
function scrollToToday(e: React.MouseEvent) {
  e.preventDefault();
  document.getElementById('today')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
