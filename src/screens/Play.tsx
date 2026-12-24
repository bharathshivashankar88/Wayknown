import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';

import { verdict } from '../components/TodayBoard';
import { Trail } from '../components/Trail';
import {
  finishJourney,
  startJourney,
  startRound,
  submitGuess,
  todayBoard,
  type Board,
  type Find,
  type Journey,
  type JourneySummary,
  type RoundStart,
} from '../lib/game';
import { lightOf, nextStep, STAGES, stageOf, towardNext } from '../lib/stages';
import { trailFor } from '../lib/trails';

type Feedback = { text: string; tone: 'good' | 'rare' | 'quiet' };
type RoundFind = Find & { round: number };
type Phase = 'loading' | 'playing' | 'between' | 'done' | 'error';

const HOME = '#/';
const CATEGORY: Record<string, string> = { food: 'Food', geography: 'Places', culture: 'Culture', language: 'Language', history: 'History' };
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function Play({ practice = false }: { practice?: boolean }) {
  const [journey, setJourney] = useState<Journey | null>(null);
  const [current, setCurrent] = useState<RoundStart | null>(null);
  const [finds, setFinds] = useState<RoundFind[]>([]);
  const [summary, setSummary] = useState<JourneySummary | null>(null);
  const [board, setBoard] = useState<Board | null>(null);
  const [phase, setPhase] = useState<Phase>('loading');
  const [left, setLeft] = useState(15);
  const [guess, setGuess] = useState('');
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [pulse, setPulse] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const advancing = useRef<number | null>(null);

  const done = useCallback(async (jp: number) => {
    try {
      const s = await finishJourney(jp);
      setSummary(s);
      setFinds(s.finds);
      setPhase('done');
      todayBoard().then(setBoard).catch(() => {});
    } catch {
      setPhase('error');
    }
  }, []);

  // begin and advance call each other, so both live in refs to stay stable
  const beginRef = useRef<(j: Journey, round: number) => Promise<void>>(async () => {});
  const advanceRef = useRef<(j: Journey, round: number) => Promise<void>>(async () => {});

  beginRef.current = async (j, round) => {
    try {
      const r = await startRound(j.journey_play_id, round);
      const remaining = Math.floor((Date.parse(r.started_at) + r.seconds * 1000 - Date.now()) / 1000);
      if (r.finished || remaining <= 0) return advanceRef.current(j, round);
      advancing.current = null;
      setCurrent(r);
      setLeft(remaining);
      setFeedback(null);
      setPhase('playing');
      setTimeout(() => inputRef.current?.focus(), 30);
    } catch {
      setPhase('error');
    }
  };

  /** Move past a round: a short "next up" moment, then the next round, or the result after the last. */
  advanceRef.current = async (j, round) => {
    if (advancing.current === round) return;
    advancing.current = round;
    if (round >= j.rounds.length) return done(j.journey_play_id);
    setPhase('between');
    setCurrent((c) => (c ? { ...c, round: round + 1 } : c));
    await new Promise((ok) => setTimeout(ok, reduceMotion() ? 500 : 1400));
    return beginRef.current(j, round + 1);
  };

  // Start (or resume) today's journey at the first unfinished round.
  useEffect(() => {
    startJourney(practice)
      .then((j) => {
        setJourney(j);
        setFinds(j.finds);
        if (j.finished) return done(j.journey_play_id);
        const next = j.rounds.find((r) => !r.finished);
        if (!next) return done(j.journey_play_id);
        return beginRef.current(j, next.round);
      })
      .catch(() => setPhase('error'));
  }, [done, practice]);

  // Countdown from the server's start time, so a refresh never adds time.
  useEffect(() => {
    if (phase !== 'playing' || !current || !journey) return;
    const end = Date.parse(current.started_at) + current.seconds * 1000;
    const t = setInterval(() => {
      const s = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) {
        clearInterval(t);
        advanceRef.current(journey, current.round);
      }
    }, 200);
    return () => clearInterval(t);
  }, [phase, current, journey]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const g = guess.trim();
    if (!g || !current || phase !== 'playing' || !journey) return;
    setGuess('');
    inputRef.current?.focus();
    try {
      const r = await submitGuess(current.play_id, g);
      if (r.status === 'found') {
        setFinds((f) => [...f, { ...r, round: current.round }]);
        setPulse((n) => n + 1);
        const rare = Number(r.share) <= 0.05;
        setFeedback({ text: `${r.answer}  +${r.points} light${rare ? ' · rare find' : ''}`, tone: rare ? 'rare' : 'good' });
      } else if (r.status === 'duplicate') {
        setFeedback({ text: `You already have ${r.answer}`, tone: 'quiet' });
      } else if (r.status === 'not_found') {
        setFeedback({ text: `“${g}” isn’t on our list`, tone: 'quiet' });
      } else {
        advanceRef.current(journey, current.round);
      }
    } catch {
      setFeedback({ text: 'That answer didn’t send. Try again.', tone: 'quiet' });
    }
  }

  const trail = trailFor(journey?.country_iso ?? 'JP');
  // Once finished, the stage is the one the server awarded
  const stage = summary && typeof summary.stage === 'number' ? summary.stage : stageOf(finds);
  const toward = towardNext(finds);
  const light = lightOf(finds);
  const country = journey?.country_name ?? 'Japan';
  const rounds = journey?.rounds ?? [];
  const roundNo = current?.round ?? 1;
  const round = rounds[roundNo - 1];
  const roundFinds = finds.filter((f) => f.round === roundNo);

  return (
    <main className="mx-auto flex h-dvh w-full max-w-[520px] flex-col bg-paper">
      <header className="shrink-0 px-3 pt-1">
        <div className="flex h-13 items-center justify-between">
          <a href={HOME} aria-label="Leave the game" className="flex size-11 items-center justify-center rounded-full text-lagoon-deep">
            <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
              <path d="M12.5 4 L6.5 10 L12.5 16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </a>
          <h1 className="display text-[28px] leading-none text-ink italic">{country}</h1>
          <Timer left={phase === 'playing' ? left : 0} total={current?.seconds ?? 15} idle={phase !== 'playing'} />
        </div>
        {rounds.length > 0 && <RoundDots total={rounds.length} current={roundNo} done={phase === 'done'} />}
      </header>

      <div className="relative min-h-0 flex-1 [container-type:size]">
        {trail && (
          <div
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-[18px]"
            style={{ width: `min(100cqw - 16px, calc((100cqh - 8px) * ${trail.width} / ${trail.height}))`, aspectRatio: `${trail.width} / ${trail.height}` }}
          >
            <img src={trail.image} alt={`Illustrated journey through ${country}`} className="absolute inset-0 size-full object-cover" />
            <Trail trail={trail} stage={stage} toward={toward} pulse={pulse} />
          </div>
        )}
        <p className="sr-only" aria-live="polite">
          {STAGES[stage].name} reached. {nextStep(finds) ?? 'Journey complete.'}
        </p>
      </div>

      <section className="shrink-0 rounded-t-[28px] bg-paper px-5 pt-4 pb-[max(14px,env(safe-area-inset-bottom))] shadow-[0_-10px_30px_rgba(23,46,60,0.12)]">
        {phase === 'done' && summary ? (
          <Done summary={summary} stage={stage} light={light} country={country} board={board} />
        ) : phase === 'error' ? (
          <div className="flex flex-col gap-3 py-2">
            <p className="text-[16px] text-ink">Today’s journey couldn’t load. Check your connection, then try again.</p>
            <button type="button" onClick={() => location.reload()} className="min-h-12 rounded-full bg-coral text-[18px] font-bold text-white">
              Try again
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-baseline justify-between">
              <p className="text-[14px] font-semibold text-lagoon-deep">
                {phase === 'between' ? 'Next up' : round ? (CATEGORY[round.category] ?? 'Round') : 'Getting ready'}
              </p>
              <p className="text-[14px] text-ink-soft">
                {STAGES[stage].name} · {light} light
              </p>
            </div>
            <h2 className="display mt-0.5 min-h-[34px] text-[26px] leading-tight text-ink italic">{round?.prompt ?? ' '}</h2>

            <form onSubmit={submit} className="mt-3 flex gap-2">
              <label htmlFor="answer" className="sr-only">
                Your answer
              </label>
              <input
                id="answer"
                ref={inputRef}
                value={guess}
                onChange={(e) => setGuess(e.target.value)}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="send"
                placeholder={phase === 'between' ? 'Get ready…' : 'Type an answer'}
                disabled={phase !== 'playing'}
                className="min-h-13 min-w-0 flex-1 rounded-2xl border-2 border-lagoon/40 bg-white px-4 text-[18px] text-ink placeholder:text-ink-soft/70 focus:border-lagoon focus:outline-none disabled:bg-paper-deep/40"
              />
              <button
                type="submit"
                disabled={phase !== 'playing'}
                className="min-h-13 rounded-2xl bg-coral px-5 text-[18px] font-bold text-white shadow-[0_3px_0_var(--color-coral-deep)] active:translate-y-[2px] active:shadow-[0_1px_0_var(--color-coral-deep)] disabled:opacity-50"
              >
                Add
              </button>
            </form>

            <div className="mt-2 flex min-h-6 items-center justify-between gap-3">
              <p role="status" className={`truncate text-[15px] font-medium ${TONE[feedback?.tone ?? 'quiet']}`}>
                {feedback?.text ?? nextStep(finds)}
              </p>
              {phase === 'playing' && journey && current && (
                <button
                  type="button"
                  onClick={() => advanceRef.current(journey, current.round)}
                  className="-mr-2 min-h-11 shrink-0 px-2 text-[14px] text-ink-soft"
                >
                  {current.round >= rounds.length ? 'Finish' : 'Next round'}
                </button>
              )}
            </div>
            <Answers finds={roundFinds} />
          </>
        )}
      </section>
    </main>
  );
}

const TONE: Record<Feedback['tone'], string> = {
  good: 'text-lagoon-deep',
  rare: 'text-coral-deep',
  quiet: 'text-ink-soft',
};

function RoundDots({ total, current, done }: { total: number; current: number; done: boolean }) {
  return (
    <div className="flex items-center justify-center gap-2 pb-2" role="img" aria-label={done ? `All ${total} rounds played` : `Round ${current} of ${total}`}>
      {Array.from({ length: total }, (_, i) => {
        const n = i + 1;
        const past = done || n < current;
        const now = !done && n === current;
        return <span key={n} className={`h-2.5 rounded-full transition-all duration-300 ${now ? 'w-7 bg-coral' : past ? 'w-2.5 bg-sun' : 'w-2.5 bg-paper-deep'}`} />;
      })}
      <span className="ml-1 text-[13px] font-semibold text-ink-soft tabular-nums">
        {done ? total : current}/{total}
      </span>
    </div>
  );
}

function Answers({ finds }: { finds: Find[] }) {
  if (!finds.length) return <div className="h-9" />;
  return (
    <ul className="mt-1 flex h-9 gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]" aria-label="Answers found this round">
      {[...finds].reverse().map((f) => (
        <li
          key={f.answer_id}
          className={`flex shrink-0 items-center rounded-full px-3 text-[14px] font-semibold text-ink ${Number(f.share) <= 0.05 ? 'bg-sun' : 'bg-paper-deep'}`}
        >
          {f.answer}
        </li>
      ))}
    </ul>
  );
}

function Timer({ left, total, idle }: { left: number; total: number; idle: boolean }) {
  const r = 18;
  const c = 2 * Math.PI * r;
  const frac = idle ? 0 : Math.max(0, Math.min(1, left / total));
  const low = left <= 5 && !idle;
  return (
    <div role="timer" aria-label={idle ? 'Timer paused' : `${left} seconds left`} className="relative flex size-12 items-center justify-center">
      <svg width="48" height="48" viewBox="0 0 48 48" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="24" cy="24" r={r} fill="none" stroke="var(--color-paper-deep)" strokeWidth="5" />
        <circle
          cx="24"
          cy="24"
          r={r}
          fill="none"
          stroke={low ? 'var(--color-coral)' : 'var(--color-lagoon)'}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - frac)}
          className="transition-[stroke-dashoffset] duration-200 ease-linear"
        />
      </svg>
      <span className={`relative text-[16px] font-bold tabular-nums ${low ? 'text-coral-deep' : 'text-ink'}`}>{idle ? '–' : left}</span>
    </div>
  );
}

function Done({
  summary,
  stage,
  light,
  country,
  board,
}: {
  summary: JourneySummary;
  stage: number;
  light: number;
  country: string;
  board: Board | null;
}) {
  const v = board ? verdict(board) : null;
  const practiceAgain = `#/play?practice=${Date.now()}`;
  if (summary.practice) {
    return (
      <div className="flex flex-col gap-3 pb-1">
        <p className="text-[14px] font-semibold text-lagoon-deep">Practice run: {summary.find_count} answers</p>
        <h2 className="display text-[30px] leading-tight text-ink">
          You reached {STAGES[stage].name} this time
        </h2>
        <p className="text-[15px] text-ink-soft">{light} light. Practice never changes your place on today’s board.</p>
        <a
          href={practiceAgain}
          className="flex min-h-14 items-center justify-center rounded-full bg-coral text-[19px] font-bold text-white shadow-[0_4px_0_var(--color-coral-deep)]"
        >
          Practice again
        </a>
        <a href={HOME} className="flex min-h-11 items-center justify-center text-[16px] font-semibold text-lagoon-deep">
          See today’s board
        </a>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3 pb-1">
      <p className="text-[14px] font-semibold text-lagoon-deep">
        Journey complete: {summary.find_count} answers across {summary.rounds.length} rounds
      </p>
      <h2 className="display text-[30px] leading-tight text-ink">
        You reached {STAGES[stage].name} in {country}
      </h2>
      <p className="min-h-[22px] text-[15px] text-ink-soft" aria-live="polite">
        {v ? v.title + '.' : `${light} light earned.`}
      </p>
      <a
        href={HOME}
        className="flex min-h-14 items-center justify-center rounded-full bg-coral text-[19px] font-bold text-white shadow-[0_4px_0_var(--color-coral-deep)]"
      >
        See today’s board
      </a>
      <a href={practiceAgain} className="flex min-h-11 items-center justify-center text-[16px] font-semibold text-lagoon-deep">
        Play again for practice
      </a>
    </div>
  );
}
