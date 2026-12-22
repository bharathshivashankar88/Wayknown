import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useState } from 'react';

import { Wordmark } from '../components/Wordmark';
import { FALLBACK_TODAY, getToday, todayLabel, unlitScene, type Today } from '../lib/today';

/** Where the game lives until screen 2 is rebuilt in this app. */
const GAME_URL = `${import.meta.env.BASE_URL}v0/light`;

export function Welcome() {
  const [today, setToday] = useState<Today>(FALLBACK_TODAY);
  const reduce = useReducedMotion();

  useEffect(() => {
    getToday().then(setToday).catch(() => {});
  }, []);

  const played = today.status === 'finished';
  const cta = played ? `See your ${today.country_name} stamp` : `Light up ${today.country_name}`;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col px-6 pt-5 pb-8">
      <header className="flex items-center justify-between">
        <Wordmark />
        <a href={GAME_URL} className="flex min-h-11 items-center px-1 text-[15px] font-semibold text-teal">
          Sign in
        </a>
      </header>

      <section aria-label={`Today's country: ${today.country_name}`} className="relative mx-auto mt-8 mb-9 [@media(max-height:720px)]:mt-5 [@media(max-height:720px)]:mb-6">
        <motion.div
          initial={reduce ? false : { y: -24, rotate: -9, opacity: 0 }}
          animate={{ y: 0, rotate: -3, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 180, damping: 16, delay: 0.1 }}
          className="relative drop-shadow-[0_14px_22px_rgba(29,42,44,0.22)]"
        >
          <TodayStamp today={today} />
        </motion.div>
        <Postmark date={todayLabel()} />
        <Sparkle className="absolute -bottom-3 -left-5 size-9" />
      </section>

      <h1 className="display text-center text-[44px] leading-[1.02] text-ink [@media(max-height:720px)]:text-[36px] [@media(max-height:680px)]:text-[32px]">How well do you know the world?</h1>
      <p className="mx-auto mt-4 max-w-[30ch] text-center text-[17px] leading-[1.5] text-ink-soft">
        One country a day. You get {today.seconds} seconds to name what you know about it, and every answer lights up its scene.
      </p>

      <div className="mt-auto flex flex-col items-stretch gap-3 pt-8 [@media(max-height:680px)]:pt-5">
        <a
          href={GAME_URL}
          className="flex min-h-14 items-center justify-center gap-3 rounded-full bg-coral text-[18px] font-bold text-white shadow-[0_4px_0_var(--color-coral-deep)] transition-transform active:translate-y-[3px] active:shadow-[0_1px_0_var(--color-coral-deep)]"
        >
          <svg width="14" height="16" viewBox="0 0 14 16" aria-hidden="true">
            <path d="M1 1.5 L13 8 L1 14.5 Z" fill="currentColor" />
          </svg>
          {cta}
        </a>
        <p className="text-center text-[14px] text-ink-soft">Free to play. No sign-up needed.</p>
      </div>
    </main>
  );
}

function TodayStamp({ today }: { today: Today }) {
  const scene = unlitScene(today.country_iso);
  return (
    <div className="perforated w-[248px] bg-[#fffdf8] p-[14px] [@media(max-height:720px)]:w-[200px] [@media(max-height:680px)]:w-[172px]">
      <div className="relative aspect-[1/1.08] overflow-hidden bg-night">
        {scene ? (
          <img
            src={scene}
            alt={`${today.country_name} drawn in line art, not lit up yet`}
            className="size-full object-cover object-[center_18%]"
          />
        ) : (
          <div className="display flex size-full items-center justify-center text-5xl text-glow">{today.country_iso}</div>
        )}
      </div>
      <div className="flex items-end justify-between pt-3 pb-1">
        <div>
          <p className="display text-[28px] leading-none text-ink">{today.country_name}</p>
          <p className="mt-1 text-[13px] text-ink-soft">Not lit yet</p>
        </div>
        <p className="text-right text-[13px] leading-tight font-semibold text-teal">
          Today's
          <br />
          country
        </p>
      </div>
    </div>
  );
}

function Postmark({ date }: { date: string }) {
  return (
    <svg
      viewBox="0 0 120 120"
      aria-hidden="true"
      className="absolute -top-6 -right-12 size-[112px] rotate-12 text-coral opacity-85"
    >
      <defs>
        <path id="pm-ring" d="M60 60 m-41 0 a41 41 0 1 1 82 0 a41 41 0 1 1 -82 0" />
      </defs>
      <circle cx="60" cy="60" r="52" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <circle cx="60" cy="60" r="31" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <text fontSize="10" fontWeight="700" letterSpacing="2.2" fill="currentColor" fontFamily="Inter Variable, sans-serif">
        <textPath href="#pm-ring" textLength="250" lengthAdjust="spacing">WAYKNOWN · DAILY STAMP ·</textPath>
      </text>
      <text x="60" y="66" textAnchor="middle" fontSize="16" fontWeight="800" fill="currentColor" fontFamily="Fraunces Variable, serif">
        {date}
      </text>
    </svg>
  );
}

function Sparkle({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={className}>
      <path d="M20 2 C21.5 13 27 18.5 38 20 C27 21.5 21.5 27 20 38 C18.5 27 13 21.5 2 20 C13 18.5 18.5 13 20 2 Z" fill="var(--color-sun)" />
    </svg>
  );
}
