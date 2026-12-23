import { useEffect, useState } from 'react';

import { PlayIcon, PrimaryLink } from '../components/Button';
import { Postmark } from '../components/Postmark';
import { Stamp } from '../components/Stamp';
import { Wordmark } from '../components/Wordmark';
import { FALLBACK_TODAY, getToday, todayLabel, type Today } from '../lib/today';

/** The game screen. */
const GAME_URL = '#/play';

export function Home() {
  const [today, setToday] = useState<Today>(FALLBACK_TODAY);

  useEffect(() => {
    getToday().then(setToday).catch(() => {});
  }, []);

  const country = today.country_name;
  // Design review only: ?light=0.5 previews the stamp part-lit
  const previewLight = Number(new URLSearchParams(location.search).get('light') ?? NaN);
  const played = today.status === 'finished';

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col px-6 pt-3 pb-[max(20px,env(safe-area-inset-bottom))]">
      <header className="flex h-12 items-center justify-between">
        <Wordmark />
        <a href={GAME_URL} className="-mr-2 flex min-h-11 items-center px-2 text-[15px] font-semibold text-lagoon-deep">
          Sign in
        </a>
      </header>

      <div className="flex flex-1 flex-col items-center justify-center gap-[clamp(14px,2.6dvh,26px)] py-2">
        <section aria-label={`Today's stamp: ${country}`} className="relative mt-2">
          <div className="float drop-shadow-[0_18px_24px_rgba(23,46,60,0.25)]">
            <Stamp
              iso={today.country_iso}
              name={country}
              light={Number.isFinite(previewLight) ? previewLight : played ? 1 : 0}
              caption={played ? 'Lit today' : 'Waiting to be lit'}
              className="w-[min(68vw,264px,calc(34dvh-26px))]"
            />
          </div>
          <Postmark date={todayLabel()} className="absolute -top-5 -right-10 size-[96px] rotate-12 opacity-85" />
          <svg viewBox="0 0 40 40" aria-hidden="true" className="absolute -bottom-2 -left-6 size-8">
            <path d="M20 2 C21.5 13 27 18.5 38 20 C27 21.5 21.5 27 20 38 C18.5 27 13 21.5 2 20 C13 18.5 18.5 13 20 2 Z" fill="var(--color-sun)" />
          </svg>
        </section>

        <div className="text-center">
          <h1 className="display mx-auto max-w-[15.5ch] text-balance text-[clamp(30px,4.4dvh,38px)] leading-[1.08] text-ink">
            How much of {country} can you light up?
          </h1>
          <p className="mx-auto mt-3 max-w-[33ch] text-[16px] leading-[1.5] text-ink-soft">
            {today.rounds} quick rounds of {Math.round(today.seconds / today.rounds)} seconds: food, cities, places and more. Every right answer moves you up the trail.
          </p>
        </div>

        <div className="flex w-full flex-col gap-2.5">
          <PrimaryLink href={GAME_URL} icon={<PlayIcon />}>
            {played ? `See your ${country} stamp` : today.status === 'in_progress' ? `Continue in ${country}` : `Light up ${country}`}
          </PrimaryLink>
          <p className="text-center text-[13px] text-ink-soft">No sign-up needed</p>
        </div>
      </div>
    </main>
  );
}
