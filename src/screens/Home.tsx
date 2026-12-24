import { useEffect, useState } from 'react';

import { PlayIcon, PrimaryLink } from '../components/Button';
import { Postmark } from '../components/Postmark';
import { TodayBoard, verdict } from '../components/TodayBoard';
import { UnfoldMap } from '../components/UnfoldMap';
import { Wordmark } from '../components/Wordmark';
import type { Board } from '../lib/game';
import { mapFor, PIECES, piecesOpen } from '../lib/maps';
import { FALLBACK_TODAY, getToday, todayLabel, topicLabel, type Today } from '../lib/today';

const GAME_URL = '#/play';

/** Before playing, the stamp stands part open as a taste of what's inside. */
const PEEK = 7;

export function Home() {
  const [today, setToday] = useState<Today>(FALLBACK_TODAY);
  const [board, setBoard] = useState<Board | null>(null);
  const [opened, setOpened] = useState<number | null>(null);

  useEffect(() => {
    getToday()
      .then(({ today, board }) => {
        setToday(today);
        setBoard(board);
        // Already played or part-way: show the map exactly as far as they got it
        if (today.status === 'new') return;
        return import('../lib/game')
          .then(({ startJourney }) => startJourney())
          .then((j) => setOpened(piecesOpen(j.finds)));
      })
      .catch(() => {});
  }, []);

  const country = today.country_name;
  const map = mapFor(today.country_iso);
  const perRound = Math.round(today.seconds / Math.max(1, today.rounds));
  const finished = today.status === 'finished';
  const v = board ? verdict(board) : null;
  const players = board?.players ?? 0;
  const date = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col px-5 min-[900px]:max-w-[1040px] pt-3 pb-[max(24px,env(safe-area-inset-bottom))]">
      <header className="flex h-12 items-center justify-between">
        <Wordmark />
        <a href={GAME_URL} className="-mr-2 flex min-h-11 items-center px-2 text-[15px] font-semibold text-lagoon-deep">
          Sign in
        </a>
      </header>

      {/* Above the fold: what this is, today's country, and the way in */}
      <section className="home-hero min-h-[calc(100dvh-72px)] py-2">
        <div className="[grid-area:head]">
          <p className="display text-[17px] text-coral-deep italic">{todayLabel()}’s travel quiz</p>
          <h1 className="display mt-1 text-balance text-[clamp(28px,4.6dvh,40px)] leading-[1.05] text-ink">
            How well do you know {country}?
          </h1>
        </div>

        <div className="[grid-area:stamp]">
          {map ? (
            <UnfoldMap
              art={map}
              country={country}
              open={opened ?? PEEK}
              className="h-[clamp(210px,37dvh,340px)] -rotate-2 min-[900px]:h-[min(76dvh,680px)]"
            />
          ) : (
            <div className="grid aspect-[2/3] h-[clamp(210px,37dvh,340px)] place-items-center bg-dusk">
              <span className="display text-[24px] text-stamp">{country}</span>
            </div>
          )}
        </div>

        <div className="flex flex-col justify-center gap-3 [grid-area:aside]">
          <Postmark date={date} className="size-[84px] -rotate-12 min-[900px]:hidden" />
          {opened === null ? (
            <p className="text-[16px] leading-[1.45] text-ink-soft [@media(max-height:700px)]:text-[15px]">
              Each right answer opens a piece of {country}. Rare ones open two.
            </p>
          ) : (
            <p className="text-[16px] leading-[1.45] text-ink-soft [@media(max-height:700px)]:text-[15px]">
              You’ve opened <strong className="font-bold text-ink">{opened} of {PIECES}</strong> pieces of {country}.
            </p>
          )}
          <p className="text-[16px] leading-[1.45] font-semibold text-ink [@media(max-height:700px)]:text-[15px]">
            {today.rounds} rounds, {perRound} seconds each
          </p>
        </div>

        <div className="[grid-area:rounds]">
          <ol className="flex flex-wrap gap-2 [@media(max-height:700px)]:gap-1.5" aria-label="Today’s rounds">
            {today.topics.map((t) => (
              <li key={t.round} className="flex items-center gap-1.5 rounded-full bg-stamp py-1 pr-3 pl-1 text-[14px] font-medium [@media(max-height:700px)]:py-[2px] [@media(max-height:700px)]:pr-2.5 [@media(max-height:700px)]:pl-[2px] [@media(max-height:700px)]:text-[13px] text-ink shadow-[inset_0_0_0_1px_var(--color-paper-deep)]">
                <span className="grid size-6 place-items-center rounded-full bg-lagoon text-[12px] [@media(max-height:700px)]:size-5 [@media(max-height:700px)]:text-[11px] font-bold text-white">{t.round}</span>
                {topicLabel(t.prompt, country)}
              </li>
            ))}
          </ol>
        </div>

        <div className="flex flex-col gap-2.5 [grid-area:start]">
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

      <div className="mx-auto w-full max-w-[560px]">
        <TodayBoard board={board} country={country} />
      </div>
    </main>
  );
}
