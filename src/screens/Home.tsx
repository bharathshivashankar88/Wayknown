import { useEffect, useState } from 'react';

import { PlayIcon, PrimaryLink } from '../components/Button';
import { Postmark } from '../components/Postmark';
import { TodayBoard, verdict } from '../components/TodayBoard';
import { Wordmark } from '../components/Wordmark';
import { heroFor } from '../lib/countries';
import type { Board } from '../lib/game';
import { FALLBACK_TODAY, getToday, todayLabel, topicLabel, type Today } from '../lib/today';

const GAME_URL = '#/play';

export function Home() {
  const [today, setToday] = useState<Today>(FALLBACK_TODAY);
  const [board, setBoard] = useState<Board | null>(null);

  useEffect(() => {
    getToday()
      .then(({ today, board }) => {
        setToday(today);
        setBoard(board);
      })
      .catch(() => {});
  }, []);

  const country = today.country_name;
  const hero = heroFor(today.country_iso);
  const perRound = Math.round(today.seconds / Math.max(1, today.rounds));
  const finished = today.status === 'finished';
  const v = board ? verdict(board) : null;
  const players = board?.players ?? 0;
  const date = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col px-5 pt-3 pb-[max(24px,env(safe-area-inset-bottom))]">
      <header className="flex h-12 items-center justify-between">
        <Wordmark />
        <a href={GAME_URL} className="-mr-2 flex min-h-11 items-center px-2 text-[15px] font-semibold text-lagoon-deep">
          Sign in
        </a>
      </header>

      {/* Above the fold: what this is, today's country, and the way in */}
      <section className="flex min-h-[calc(100dvh-72px)] flex-col justify-center gap-[clamp(10px,2.2dvh,22px)] py-2">
        <div>
          <p className="display text-[17px] text-coral-deep italic">{todayLabel()}’s travel quiz</p>
          <h1 className="display mt-1 text-balance text-[clamp(28px,4.6dvh,40px)] leading-[1.05] text-ink">
            How well do you know {country}?
          </h1>
        </div>

        <figure className="relative">
          <div className="overflow-hidden rounded-[22px] border-[5px] border-stamp bg-paper-deep shadow-[0_14px_30px_-14px_rgba(23,46,60,0.45)]">
            {hero ? (
              <img
                src={hero.src}
                alt={`A painted journey through ${country}`}
                className="h-[clamp(120px,27dvh,250px)] w-full object-cover"
                style={{ objectPosition: hero.position }}
                fetchPriority="high"
              />
            ) : (
              <div className="grid h-[clamp(120px,27dvh,250px)] place-items-center bg-dusk">
                <span className="display text-[28px] text-stamp">{country}</span>
              </div>
            )}
          </div>
          <Postmark date={date} className="absolute -top-6 -right-3 size-[86px] rotate-12 opacity-90 drop-shadow-[0_1px_0_rgba(255,252,245,0.9)]" />
        </figure>

        <div>
          <p className="text-[16px] leading-[1.5] text-ink-soft [@media(max-height:700px)]:text-[15px] [@media(max-height:700px)]:leading-[1.4]">
            Name as many things from {country} as you can: {today.rounds} rounds, {perRound} seconds each. Rare answers climb the trail faster.
          </p>
          <ol className="mt-3 flex flex-wrap gap-2 [@media(max-height:700px)]:mt-2 [@media(max-height:700px)]:gap-1.5" aria-label="Today’s rounds">
            {today.topics.map((t) => (
              <li key={t.round} className="flex items-center gap-1.5 rounded-full bg-stamp py-1 pr-3 pl-1 text-[14px] font-medium [@media(max-height:700px)]:py-[2px] [@media(max-height:700px)]:pr-2.5 [@media(max-height:700px)]:pl-[2px] [@media(max-height:700px)]:text-[13px] text-ink shadow-[inset_0_0_0_1px_var(--color-paper-deep)]">
                <span className="grid size-6 place-items-center rounded-full bg-lagoon text-[12px] [@media(max-height:700px)]:size-5 [@media(max-height:700px)]:text-[11px] font-bold text-white">{t.round}</span>
                {topicLabel(t.prompt, country)}
              </li>
            ))}
          </ol>
        </div>

        <div className="flex flex-col gap-2.5">
          <PrimaryLink href={GAME_URL} icon={finished ? undefined : <PlayIcon />}>
            {finished ? 'See your journey' : today.status === 'in_progress' ? 'Continue your journey' : 'Start today’s journey'}
          </PrimaryLink>
          {finished && (
            <a href={`#/play?practice=${Date.now()}`} className="-mt-1 flex min-h-11 items-center justify-center text-[16px] font-semibold text-lagoon-deep">
              Play again for practice
            </a>
          )}
          <p className="text-center text-[14px] text-ink-soft">
            {finished && v
              ? v.title
              : players > 0
                ? `${players.toLocaleString('en-IN')} ${players === 1 ? 'traveller has' : 'travellers have'} played today. No sign-up needed.`
                : 'Free, daily, no sign-up needed.'}
          </p>
        </div>
      </section>

      <TodayBoard board={board} country={country} />
    </main>
  );
}
