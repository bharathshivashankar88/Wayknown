import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { flushSync } from 'react-dom';

import { MapGrid, StampRow } from '../components/Board';
import { BrandLine, Button, ButtonLink, Page, TextLink } from '../components/ui';
import { answerDaily, at, exploredBy, getPackResult, getPacks, getRankings, openQuestion, overLimit, stampsOf, startDaily, startPack, type Daily, type Pack, type Reply, type Run } from '../lib/api';
import { CLOTH, countryArt, LEVELS, type CountryArt } from '../lib/countries';
import { flyTo } from '../lib/fly';

type Props = { daily: Daily; practice: boolean; onRun: (run: Run) => void };

export function Play({ daily, practice, onRun }: Props) {
  const [run, setRun] = useState<Run | null>(practice ? null : daily.run);
  const [reply, setReply] = useState<Reply | null>(null);
  const [guess, setGuess] = useState('');
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(0); // the question whose twenty seconds are over
  const [failed, setFailed] = useState<'open' | 'send' | 'limit' | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const started = useRef(false);

  const keep = useCallback(
    (r: Run) => {
      setRun(r);
      if (!r.practice) onRun(r);
    },
    [onRun],
  );

  /** Opening a question shows its words and starts its clock on the server. */
  const open = useCallback(
    async (id?: number) => {
      setFailed(null);
      try {
        keep(await openQuestion(id ?? (await (daily.pack ? startPack(daily.country_iso) : startDaily(practice))).id));
      } catch (e) {
        setFailed(overLimit(e) ? 'limit' : 'open');
      }
    },
    [keep, practice, daily.pack, daily.country_iso],
  );

  useEffect(() => {
    if (started.current || run?.finished) return;
    started.current = true;
    void open(run?.id);
  }, [run, open]);

  const settled = reply?.status === 'correct' || reply?.status === 'missed';
  const round = settled ? reply!.round! : (run?.questions.find((q) => !q.done)?.round ?? 1);
  const question = run?.questions[round - 1];
  const finished = !!run?.finished && !settled;
  const words = question?.question ?? null;

  useEffect(() => {
    if (settled) next.current?.focus({ preventScroll: true });
    else if (words && matchMedia('(pointer: fine)').matches) input.current?.focus();
  }, [settled, words]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!run || !words || busy || !guess.trim()) return;
    setBusy(true);
    setFailed(null);
    try {
      const r = await answerDaily(run.id, guess.trim());
      setReply(r);
      keep(r.run);
      setGuess('');
      if (r.status === 'again') input.current?.focus();
    } catch {
      setFailed('send');
    } finally {
      setBusy(false);
    }
  }

  function carryOn() {
    if (reply?.stamp) flyTo(document.querySelector('[data-won]'), document.querySelector(`[data-slot="${reply.stamp}"]`));
    // Focus inside the tap itself: phones only bring up the keyboard then, and the clock is about to start
    flushSync(() => setReply(null));
    input.current?.focus();
    if (!run!.finished) void open(run!.id);
  }

  const art = countryArt(daily.country_iso)!;

  // A stamp just won is still in the player's hand: it joins the row on Continue
  const counts = stampsOf(run).map((n, i) => n - (settled && reply?.stamp === i + 1 ? 1 : 0));
  const best = Math.max(0, ...(run?.questions.map((q) => q.stamp ?? 0) ?? []));
  // How much height everything but the map needs, so the map takes what is left
  const rest = finished ? '520px' : '466px';
  return (
    <Page className={finished && best > 0 ? `on-flag ${art.bold ? 'bold' : ''}` : ''} right={!finished && <p key={round} className="turns font-serif text-[21px] font-bold">{`${round} of ${daily.questions}`}</p>}>
      <div className={`screen ${finished ? '' : 'playing'}`} style={{ ['--rest' as string]: rest }}>
        <div>
          <h1 className={`country-title font-serif text-[34px] leading-none font-bold ${finished ? 'sr-only' : ''}`}>{daily.country}</h1>
          {finished && best > 0 ? (
            <Won art={art} level={best} run={run!} />
          ) : (
            <div className="map-box">
              <MapGrid art={art} explored={exploredBy(run)} next={words && !settled && !finished ? round : undefined} missed={reply?.status === 'missed' ? round : undefined} />
            </div>
          )}
          <StampRow art={art} counts={counts} />
        </div>

        <div className="desk-card flex flex-col">
          {failed === 'open' ? (
            <div className="text-center">
              <p className="mb-4 text-[18px]">The question didn’t load. Check your connection.</p>
              <Button onClick={() => void open(run?.id)}>Try again</Button>
            </div>
          ) : failed === 'limit' ? (
            <div className="text-center">
              <p className="mb-4 text-[18px]">That’s 30 games for fun today. More tomorrow.</p>
              <ButtonLink href="#/">Back to home</ButtonLink>
            </div>
          ) : finished ? (
            <Finished daily={daily} run={run!} />
          ) : settled ? (
            <Result reply={reply!} art={art}>
              <Button ref={next} onClick={carryOn}>
                Continue
              </Button>
            </Result>
          ) : (
            <form onSubmit={submit} className="on-card arrives flex flex-col gap-[clamp(8px,1.5dvh,16px)]">
              <Clock key={`${round}-${!!words}`} from={words ? (question!.seconds_left ?? 0) : null} onOver={() => setSlow(round)} />
              <label htmlFor="answer" className="min-h-[29px] font-serif text-[clamp(22px,6.4vw,27px)] leading-[1.15] font-bold text-balance">
                <span key={words ?? round} className="turns block">
                  {words ?? <span className="text-navy-soft">Next stop…</span>}
                </span>
              </label>
              <div>
                <input
                  id="answer"
                  ref={input}
                  value={guess}
                  onChange={(e) => setGuess(e.target.value)}
                  maxLength={80}
                  placeholder="Your answer"
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="send"
                  aria-describedby="hint"
                  className={`min-h-14 w-full rounded-xl border-2 border-navy/45 bg-white px-4 text-[19px] placeholder:text-navy-soft focus:border-navy focus:outline-none ${question?.tries ? 'nudge' : ''}`}
                />
                <p id="hint" role="status" className={`mt-1 min-h-6 text-[16px] font-semibold ${question?.tries || failed ? 'text-red-deep' : 'text-navy-soft'}`}>
                  {failed === 'send' ? 'That didn’t send. Try again.' : question?.tries ? 'Not on our list. One more try, for half points.' : slow === round ? 'No rush now. A right answer earns a Common stamp.' : ''}
                </p>
              </div>
              <Button type="submit" disabled={busy || !words}>
                {busy ? 'Checking…' : 'Submit'}
              </Button>
            </form>
          )}
        </div>
      </div>
    </Page>
  );
}

/** Twenty seconds for rare stamps. The server keeps the real time; this only shows it. */
function Clock({ from, onOver }: { from: number | null; onOver: () => void }) {
  const [left, setLeft] = useState(from ?? 20);
  const over = useRef(onOver);
  useEffect(() => {
    if (from === null) return;
    const end = Date.now() + from * 1000;
    const t = setInterval(() => {
      const s = Math.max(0, (end - Date.now()) / 1000);
      setLeft(s);
      if (s === 0) {
        clearInterval(t);
        over.current();
      }
    }, 250);
    return () => clearInterval(t);
  }, [from]);
  return (
    <div role="timer" aria-label={`${Math.ceil(left)} seconds left for rare stamps`} className="h-3 overflow-hidden rounded-full border border-amber/40 bg-stamp">
      <div className="h-full rounded-full bg-amber transition-[width] duration-300 ease-linear" style={{ width: `${(left / 20) * 100}%` }} />
    </div>
  );
}

/** "12% of travellers say this", honest about whether that is counted or our estimate */
function said(r: Reply): string {
  const p = (r.share ?? 0) * 100;
  const many = p >= 1 ? `${Math.round(p)}%` : 'Fewer than 1%';
  return r.estimated ? `We expect ${many.charAt(0).toLowerCase() + many.slice(1)} of travellers to say this.` : `${many} of travellers say this.`;
}

function Result({ reply, art, children }: { reply: Reply; art: CountryArt; children: React.ReactNode }) {
  if (reply.status === 'missed') {
    return (
      <div className="arrives text-center" aria-live="polite">
        <h2 className="font-serif text-[34px] leading-tight font-bold">Not this time</h2>
        <p className="mt-1 mb-6 text-[19px]">
          You could have said <strong>{reply.answer}</strong>.
        </p>
        {children}
      </div>
    );
  }
  const level = LEVELS[reply.stamp! - 1];
  const stamp = art.stamps[reply.stamp! - 1];
  return (
    <div>
      <div className="mb-[clamp(10px,2dvh,20px)] flex items-center gap-5" aria-live="polite">
        <img
          data-won
          src={stamp.src}
          alt={`${stamp.name} stamp`}
          className="lands h-[clamp(130px,23dvh,240px)] w-auto shrink-0 -rotate-2 drop-shadow-[0_6px_8px_rgba(70,45,10,0.35)]"
          style={{ aspectRatio: '560 / 1130' }}
        />
        <div className="arrives min-w-0">
          <p className="text-[17px] font-bold" style={{ color: level.colour }}>
            {level.name} stamp, +{reply.points}
          </p>
          <h2 className="font-serif text-[clamp(28px,8vw,36px)] leading-[1.1] font-bold break-words">{reply.answer}</h2>
          <p className="mt-1.5 text-[17px] leading-snug">{said(reply)}</p>
          {(reply.slow || reply.second_try) && (
            <p className="mt-1 text-[15px] text-navy-soft">
              {reply.slow ? 'After 20 seconds every stamp is Common.' : ''} {reply.second_try ? 'Second try, half points.' : ''}
            </p>
          )}
        </div>
      </div>
      {children}
    </div>
  );
}

/** The end of a game: the rarest stamp of the day on the country's flag, with the map as a small print beside it. */
function Won({ art, level, run }: { art: CountryArt; level: number; run: Run }) {
  const stamp = art.stamps[level - 1];
  const spot = useRef<HTMLDivElement>(null);
  const [flag, setFlag] = useState<CSSProperties>();

  // the flag fills the page, with its emblem right behind the stamp
  useLayoutEffect(() => {
    const place = () => {
      const { left, top, width, height } = spot.current!.getBoundingClientRect();
      const size = height * art.flagSize;
      const y = top + scrollY + height / 2;
      setFlag({ backgroundPosition: `center, ${left + width / 2 - size / 2}px ${y - size / 2}px`, backgroundSize: `cover, ${size}px` });
    };
    place();
    const seen = new ResizeObserver(place);
    seen.observe(document.body);
    seen.observe(spot.current!);
    return () => seen.disconnect();
  }, [art.flagSize]);

  return (
    <div className="won">
      <div aria-hidden="true" className="flag" style={{ backgroundImage: `url(${CLOTH}), url(${art.flag})`, ...flag }} />
      <div ref={spot} className="won-stamp">
        <div className={`lands size-full ${level === 5 ? 'foil' : ''}`} style={{ ['--shape' as string]: `url(${stamp.src})` }}>
          <img src={stamp.src} alt={`${LEVELS[level - 1].name} stamp: ${stamp.name}`} className="size-full" />
        </div>
      </div>
      <div className="won-map arrives" role="img" aria-label={`Your map, ${run.score} of 5 found`}>
        <MapGrid art={art} explored={exploredBy(run)} />
      </div>
    </div>
  );
}

function Finished({ daily, run }: { daily: Daily; run: Run }) {
  const [place, setPlace] = useState('');
  const [next, setNext] = useState<Pack | null>(null);
  useEffect(() => {
    if (run.practice) return;
    getPacks()
      .then((all) => setNext(all.find((p) => !p.finished && p.country_iso !== daily.country_iso) ?? null))
      .catch(() => {});
    const line = daily.pack
      ? getPackResult(daily.country_iso).then((r) => r && (r.beat_pct === null ? 'You’re the first to finish it.' : r.rank === 1 ? `Best score in ${daily.country} so far!` : `You beat ${r.beat_pct}% of travellers here.`))
      : getRankings('today').then((r) => r.me && (r.beat_pct === null ? 'You’re the first to finish today.' : r.me.rank === 1 ? 'Top of today’s ranking!' : `You beat ${r.beat_pct}% of today’s travellers.`));
    line.then((t) => t && setPlace(t)).catch(() => {});
  }, [run.practice, daily.pack, daily.country_iso, daily.country]);
  return (
    <div className="flex flex-col gap-3 text-center">
      <div>
        <BrandLine />
        <h2 className="font-serif text-[36px] leading-tight font-bold">{daily.country} explored</h2>
        <p className="mt-1 text-[19px] font-semibold">
          {run.score} of {daily.questions} right, {run.points} points
        </p>
        <p className="min-h-7 text-[17px] text-navy-soft" aria-live="polite">
          {run.practice ? 'Games for fun don’t count towards your passport.' : place}
        </p>
      </div>
      {run.practice ? (
        <ButtonLink href="#/">Back to home</ButtonLink>
      ) : (
        <>
          <ButtonLink href={at(daily, 'share')}>Share your stamp</ButtonLink>
          <ButtonLink href={next ? `#/c/${next.country_iso}` : '#/ranking/world'} outline>
            {next ? `Next stop: ${next.country}` : 'See the World ranking'}
          </ButtonLink>
          <div className="flex justify-center gap-8">
            <TextLink href={daily.pack ? '#/ranking/world' : '#/ranking'}>Ranking</TextLink>
            <TextLink href="#/">Back to home</TextLink>
          </div>
        </>
      )}
    </div>
  );
}
