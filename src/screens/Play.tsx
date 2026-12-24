import { useEffect, useRef, useState, type FormEvent } from 'react';

import { Minis, Stamp } from '../components/Stamp';
import { Button, ButtonLink, CalendarIcon, Page, Rule, TextLink } from '../components/ui';
import { answerDaily, partsOf, startDaily, type Daily, type Reply, type Run } from '../lib/api';
import { countryArt } from '../lib/countries';

type Props = { daily: Daily; practice: boolean; onRun: (run: Run) => void };

export function Play({ daily, practice, onRun }: Props) {
  const [run, setRun] = useState<Run | null>(practice ? null : daily.run);
  const [reply, setReply] = useState<Reply | null>(null);
  const [guess, setGuess] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<'start' | 'send' | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const started = useRef(false);

  useEffect(() => {
    if (run || started.current) return;
    started.current = true;
    startDaily(practice)
      .then((r) => {
        setRun(r);
        if (!r.practice) onRun(r);
      })
      .catch(() => setFailed('start'));
  }, [run, practice, onRun]);

  const settled = reply?.status === 'correct' || reply?.status === 'missed';
  const open = run?.questions.find((q) => !q.done);
  // While a result is showing, stay on the question it belongs to
  const round = settled ? reply!.round! : (open?.round ?? daily.questions);
  const question = run?.questions[round - 1];
  const finished = !!run?.finished && !settled;

  useEffect(() => {
    if (settled) next.current?.focus({ preventScroll: true });
    else if (question && matchMedia('(pointer: fine)').matches) input.current?.focus();
  }, [settled, question]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!run || busy || !guess.trim()) return;
    setBusy(true);
    setFailed(null);
    try {
      const r = await answerDaily(run.id, guess.trim());
      setReply(r);
      setRun(r.run);
      if (!r.run.practice) onRun(r.run);
      setGuess('');
      if (r.status === 'again') input.current?.focus();
    } catch {
      setFailed('send');
    } finally {
      setBusy(false);
    }
  }

  const art = countryArt(daily.country_iso)!;
  const parts = partsOf(run);

  return (
    <Page
      right={
        <a href="#/" className="flex min-h-11 items-center gap-2 text-[17px] font-semibold">
          <CalendarIcon /> Today
        </a>
      }
    >
      <div className="screen flex-1" style={{ ['--stamp-h' as string]: '39dvh' }}>
        <div className="flex flex-col items-center gap-2 [grid-area:stamp]">
          <Rule className="text-[18px]" as="h1">
            {practice ? `${daily.country}, for fun` : 'Today’s country'}
          </Rule>
          <Stamp art={art} parts={parts} started={!!run} here={!finished} className="stamp-size" />
        </div>

        <div className="flex flex-col gap-[clamp(10px,2dvh,20px)] [grid-area:panel]">
          <div className="flex items-center gap-3">
            <Minis art={art} parts={parts} current={finished ? undefined : round} />
            <p className="shrink-0 text-[16px] font-bold tabular-nums">
              {finished ? run!.score : round} of {daily.questions}
            </p>
          </div>

          {failed === 'start' ? (
            <div className="text-center">
              <p className="mb-4 text-[18px]">Today’s questions didn’t load. Check your connection.</p>
              <Button onClick={() => location.reload()}>Try again</Button>
            </div>
          ) : !run ? (
            <p className="py-8 text-center text-[18px] text-navy-soft">Packing your bags…</p>
          ) : finished ? (
            <div className="flex flex-col gap-3 text-center">
              <h2 className="text-[34px] leading-tight font-bold">{daily.country} explored</h2>
              {run.practice ? (
                <>
                  <ButtonLink href="#/">Back to home</ButtonLink>
                  <p className="text-[15px] text-navy-soft">Games for fun don’t change your passport.</p>
                </>
              ) : (
                <>
                  <ButtonLink href="#/share">Share postcard</ButtonLink>
                  <ButtonLink href="#/" outline>
                    Back to home
                  </ButtonLink>
                  <TextLink href="#/play/again">Play again for fun</TextLink>
                </>
              )}
            </div>
          ) : settled ? (
            <div className="text-center" aria-live="polite">
              <h2 className="text-[34px] leading-tight font-bold">{reply!.status === 'correct' ? reply!.answer : 'Not this time'}</h2>
              <p className="mt-1 mb-[clamp(14px,2.6dvh,26px)] text-[19px] font-semibold">
                {reply!.status === 'correct' ? 'Correct! Destination unlocked.' : `You could have said ${reply!.answer}.`}
              </p>
              <Button ref={next} onClick={() => setReply(null)}>
                Continue
              </Button>
            </div>
          ) : (
            <form onSubmit={submit} className="flex flex-col gap-[clamp(10px,1.8dvh,18px)]">
              <label htmlFor="answer" className="text-[20px] leading-snug font-bold">
                {question?.question}
              </label>
              <div>
                <input
                  id="answer"
                  ref={input}
                  key={question!.tries}
                  value={guess}
                  onChange={(e) => setGuess(e.target.value)}
                  maxLength={80}
                  placeholder="Your answer"
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="send"
                  aria-describedby="hint"
                  className={`min-h-14 w-full rounded-xl border-2 border-navy/45 bg-white px-4 text-[19px] placeholder:text-navy-soft focus:border-navy focus:outline-none ${question!.tries ? 'nudge' : ''}`}
                />
                <p id="hint" role="status" className={`mt-1.5 min-h-6 text-[16px] font-semibold ${failed || question!.tries ? 'text-red-deep' : 'text-navy-soft'}`}>
                  {failed === 'send' ? 'That didn’t send. Try again.' : question!.tries ? 'Not on our list. One more try.' : 'Two tries. Small spelling slips are fine.'}
                </p>
              </div>
              <Button type="submit" disabled={busy}>
                {busy ? 'Checking…' : 'Submit'}
              </Button>
            </form>
          )}
        </div>
      </div>
    </Page>
  );
}
