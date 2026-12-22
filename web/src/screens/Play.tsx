import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';

import { Trail } from '../components/Trail';
import { finishPlay, startPlay, submitGuess, type Find, type Play as PlayState, type Summary } from '../lib/game';
import { lightOf, nextStep, STAGES, stageOf, towardNext } from '../lib/stages';
import { trailFor } from '../lib/trails';

type Feedback = { text: string; tone: 'good' | 'rare' | 'quiet' | 'miss' };

const HOME = '#/';

export function Play() {
  const [play, setPlay] = useState<PlayState | null>(null);
  const [finds, setFinds] = useState<Find[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [left, setLeft] = useState(60);
  const [guess, setGuess] = useState('');
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [pulse, setPulse] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const finishing = useRef(false);

  const finish = useCallback(async (id: number) => {
    if (finishing.current) return;
    finishing.current = true;
    try {
      const s = await finishPlay(id);
      setSummary(s);
      setFinds(s.finds);
    } catch {
      setError('Could not save your game. Check your connection and try again.');
      finishing.current = false;
    }
  }, []);

  // Start (or resume) today's game straight away, then put the cursor in the answer box.
  useEffect(() => {
    startPlay()
      .then((p) => {
        setPlay(p);
        setFinds(p.finds);
        const remaining = Math.floor((Date.parse(p.started_at) + p.seconds * 1000 - Date.now()) / 1000);
        if (p.finished || remaining <= 0) return finish(p.play_id);
        setLeft(remaining);
        setTimeout(() => inputRef.current?.focus(), 50);
      })
      .catch(() => setError('Could not start today’s game. Check your connection and try again.'));
  }, [finish]);

  // Countdown from the server's start time, so a refresh never adds time.
  useEffect(() => {
    if (!play || summary) return;
    const end = Date.parse(play.started_at) + play.seconds * 1000;
    const t = setInterval(() => {
      const s = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) {
        clearInterval(t);
        finish(play.play_id);
      }
    }, 250);
    return () => clearInterval(t);
  }, [play, summary, finish]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const g = guess.trim();
    if (!g || !play || summary) return;
    setGuess('');
    inputRef.current?.focus();
    try {
      const r = await submitGuess(play.play_id, g);
      if (r.status === 'found') {
        setFinds((f) => [...f, r]);
        setPulse((n) => n + 1);
        const rare = Number(r.share) <= 0.05;
        setFeedback({ text: `${r.answer}  +${r.points} light${rare ? ' · rare find' : ''}`, tone: rare ? 'rare' : 'good' });
      } else if (r.status === 'duplicate') {
        setFeedback({ text: `You already have ${r.answer}`, tone: 'quiet' });
      } else if (r.status === 'not_found') {
        setFeedback({ text: `“${g}” isn’t on our list`, tone: 'miss' });
      } else {
        finish(play.play_id);
      }
    } catch {
      setFeedback({ text: 'That answer didn’t send. Try again.', tone: 'miss' });
    }
  }

  const trail = trailFor(play?.country_iso ?? 'JP');
  const stage = stageOf(finds);
  const toward = towardNext(finds);
  const light = lightOf(finds);
  const country = play?.country_name ?? 'Japan';
  const seconds = play?.seconds ?? 60;
  const done = !!summary;

  return (
    <main className="mx-auto flex h-dvh w-full max-w-[520px] flex-col bg-paper">
      <header className="flex h-14 shrink-0 items-center justify-between px-3">
        <a href={HOME} aria-label="Leave the game" className="flex size-11 items-center justify-center rounded-full text-lagoon-deep">
          <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
            <path d="M12.5 4 L6.5 10 L12.5 16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </a>
        <h1 className="display text-[28px] leading-none text-ink italic">{country}</h1>
        <Timer left={left} total={seconds} done={done} />
      </header>

      <div className="relative min-h-0 flex-1 [container-type:size]">
        {trail && (
          <div
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 overflow-hidden"
            style={{ width: `min(100cqw, calc(100cqh * ${trail.width} / ${trail.height}))`, aspectRatio: `${trail.width} / ${trail.height}` }}
          >
            <img src={trail.image} alt={`Illustrated map of ${country}`} className="absolute inset-0 size-full object-cover" />
            <Trail trail={trail} stage={stage} toward={toward} pulse={pulse} />
          </div>
        )}
        <p className="sr-only" aria-live="polite">
          {STAGES[stage].name} reached. {nextStep(finds) ?? 'Journey complete.'}
        </p>
      </div>

      <section className="shrink-0 rounded-t-[28px] bg-paper px-5 pt-4 pb-[max(16px,env(safe-area-inset-bottom))] shadow-[0_-10px_30px_rgba(23,46,60,0.12)]">
        {done ? (
          <Done summary={summary} stage={stage} light={light} country={country} />
        ) : (
          <>
            <div className="flex items-baseline justify-between">
              <p className="text-[14px] font-semibold text-lagoon-deep">{STAGES[stage].name} · {light} light</p>
              <button type="button" onClick={() => play && finish(play.play_id)} className="-mr-2 min-h-11 px-2 text-[14px] text-ink-soft">
                Finish
              </button>
            </div>
            <h2 className="display -mt-1 text-[26px] leading-tight text-ink italic">{play?.prompt ?? 'Getting today’s country ready'}</h2>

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
                placeholder="Type an answer"
                disabled={!play}
                className="min-h-13 min-w-0 flex-1 rounded-2xl border-2 border-lagoon/40 bg-white px-4 text-[18px] text-ink placeholder:text-ink-soft/70 focus:border-lagoon focus:outline-none"
              />
              <button
                type="submit"
                disabled={!play}
                className="min-h-13 rounded-2xl bg-coral px-5 text-[18px] font-bold text-white shadow-[0_3px_0_var(--color-coral-deep)] active:translate-y-[2px] active:shadow-[0_1px_0_var(--color-coral-deep)] disabled:opacity-60"
              >
                Add
              </button>
            </form>

            <p role="status" className={`mt-2 min-h-6 text-[15px] font-medium ${TONE[feedback?.tone ?? 'quiet']}`}>
              {error ?? feedback?.text ?? nextStep(finds)}
            </p>
            <Answers finds={finds} />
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
  miss: 'text-ink-soft',
};

function Answers({ finds }: { finds: Find[] }) {
  if (!finds.length) return <div className="h-9" />;
  return (
    <ul className="mt-1 flex h-9 gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]" aria-label="Answers found so far">
      {[...finds].reverse().map((f) => {
        const rare = Number(f.share) <= 0.05;
        return (
          <li
            key={f.answer_id}
            className={`flex shrink-0 items-center rounded-full px-3 text-[14px] font-semibold ${rare ? 'bg-sun text-ink' : 'bg-paper-deep text-ink'}`}
          >
            {f.answer}
          </li>
        );
      })}
    </ul>
  );
}

function Timer({ left, total, done }: { left: number; total: number; done: boolean }) {
  const r = 18;
  const c = 2 * Math.PI * r;
  const frac = done ? 0 : Math.max(0, Math.min(1, left / total));
  const low = left <= 10 && !done;
  return (
    <div role="timer" aria-label={done ? 'Time is up' : `${left} seconds left`} className="relative flex size-12 items-center justify-center">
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
          className="transition-[stroke-dashoffset] duration-300 ease-linear"
        />
      </svg>
      <span className={`relative text-[16px] font-bold tabular-nums ${low ? 'text-coral-deep' : 'text-ink'}`}>{done ? '0' : left}</span>
    </div>
  );
}

function Done({ summary, stage, light, country }: { summary: Summary; stage: number; light: number; country: string }) {
  return (
    <div className="flex flex-col gap-3 pb-1">
      <p className="text-[14px] font-semibold text-lagoon-deep">Time’s up · {summary.find_count} of {summary.answer_count} answers</p>
      <h2 className="display text-[30px] leading-tight text-ink">
        You reached {STAGES[stage].name} in {country}
      </h2>
      <p className="text-[15px] text-ink-soft">{light} light earned. Your stamp is ready.</p>
      <a
        href={HOME}
        className="flex min-h-14 items-center justify-center rounded-full bg-coral text-[19px] font-bold text-white shadow-[0_4px_0_var(--color-coral-deep)]"
      >
        See your stamp
      </a>
    </div>
  );
}
