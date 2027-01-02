import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { flushSync } from 'react-dom';

import { MapGrid, StampRow } from '../components/Board';
import { Route } from '../components/Route';
import { Tomorrow, Trail } from '../components/Trail';
import { Versus } from '../components/Versus';
import { Button, ButtonLink, Page, TextLink } from '../components/ui';
import { acceptDare, answerDaily, at, exploredBy, getPackResult, getRankings, getTrail, makeDare, openQuestion, overLimit, stampsInOrder, stampsOf, startDaily, startPack, type Daily, type Dare, type Explore, type Reply, type Run, type Trail as Walk } from '../lib/api';
import { Stars } from '../components/Stars';
import { countryArt, INKS, LEVELS, type CountryArt } from '../lib/countries';
import { LINK } from '../lib/brand';
import { dareLink, dareText, outOf } from '../lib/dare';
import { Ask, knows, learned } from '../games/Help';
import { Onward, Rise, stood, type Stood } from '../games/Rise';
import { land } from '../games/games';
import { flyTo } from '../lib/fly';
import { count } from '../lib/steps';
import { useInstall } from '../lib/install';
import { wonBy } from '../lib/perks';
import { calm } from '../lib/seen';

/** `dare`: a friend's score waiting to be met; `onMet` once this player has finished a game. */
type Props = { daily: Daily; practice: boolean; onRun: (run: Run) => void; dare?: Dare | null; onMet: () => void; all: Explore | null };

export function Play({ daily, practice, onRun, dare, onMet, all }: Props) {
  const [was, setWas] = useState(() => stood(all, daily.country_iso, 'rare'));
  if (!was && all) setWas(stood(all, daily.country_iso, 'rare') ?? { score: 0, ever: false });
  const [learning] = useState(() => !practice && !knows('rare')); // the first question explains the game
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
        keep(await openQuestion(id ?? (await (daily.pack ? startPack(daily.country_iso, daily.dare) : startDaily(practice))).id));
      } catch (e) {
        setFailed(overLimit(e) ? 'limit' : 'open');
      }
    },
    [keep, practice, daily.pack, daily.country_iso, daily.dare],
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
  const coached = learning && round === 1;
  useEffect(() => {
    if (coached && settled) learned('rare');
  }, [coached, settled]);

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
    if (run!.finished) scrollTo(0, 0);
    else void open(run!.id);
  }

  const art = countryArt(daily.country_iso)!;

  // A stamp just won is still in the player's hand: it joins the row on Continue
  const counts = stampsOf(run).map((n, i) => n - (settled && reply?.stamp === i + 1 ? 1 : 0));
  if (finished) {
    return (
      <Page tab="Home">
        <Finished daily={daily} run={run!} dare={practice ? null : dare} onMet={onMet} all={all} was={was} />
        {!practice && <After />}
      </Page>
    );
  }
  return (
    <Page right={<Route run={run} round={round} total={daily.questions} />} close={`#/c/${daily.country_iso}`}>
      {/* --rest: how much height everything but the map needs, so the map takes what is left */}
      <div className="screen playing" style={{ ['--rest' as string]: coached ? '520px' : '466px' }}>
        <div>
          <div className="flex items-center justify-between">
            <h1 className="country-title font-serif text-[34px] leading-none font-bold">{daily.country}</h1>
            <Ask id="rare" iso={daily.country_iso} />
          </div>
          <div className="map-box">
            <MapGrid art={art} explored={exploredBy(run)} next={words && !settled ? round : undefined} missed={reply?.status === 'missed' ? round : undefined} />
          </div>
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
          ) : settled ? (
            <Result reply={reply!} art={art}>
              {coached && <p className="mb-3 text-center text-[16px] font-semibold text-balance">Now the clock starts: answer within 20 seconds to win the rare stamps.</p>}
              <Button ref={next} onClick={carryOn}>
                Continue
              </Button>
            </Result>
          ) : (
            <form onSubmit={submit} className="on-card arrives flex flex-col gap-[clamp(8px,1.5dvh,16px)]">
              {coached && (
                <p className="coach">
                  <b>The rarer your answer, the better.</b> Cities in Norway? Oslo is common, Hammerfest is legendary.{question?.untimed ? ' No clock yet, so take your time.' : ''}
                </p>
              )}
              {!(coached && (question?.untimed || !words)) && !question?.untimed && <Clock key={`${round}-${!!words}`} from={words ? (question!.seconds_left ?? 0) : null} onOver={() => setSlow(round)} />}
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
          Which answers would have counted? That stays a secret. Ask a friend what they’d say.
        </p>
        {children}
      </div>
    );
  }
  const level = LEVELS[reply.stamp! - 1];
  return (
    <div>
      <div className={`booked level-${reply.stamp}`} style={{ ['--ink' as string]: level.colour }} aria-live="polite">
        <Ceremony stamp={art.stamps[reply.stamp! - 1]} country={art.name} ink={level.colour} />
        <div className="arrives min-w-0 flex-1">
          <Stars level={reply.stamp!} all className="earned" />
          <p className="text-[17px] leading-tight font-bold" style={{ color: level.colour }}>
            {level.name}, +{reply.points}
            <span className="sr-only"> points, level {reply.stamp} of 5</span>
          </p>
          <h2 className="font-serif text-[clamp(24px,7vw,34px)] leading-[1.08] font-bold break-words">{reply.answer}</h2>
          <p className="mt-1 text-[16px] leading-snug">{said(reply)}</p>
          {reply.slow || reply.second_try ? (
            <p className="mt-1 text-[15px] leading-snug text-navy-soft">
              {reply.slow ? 'After 20 seconds every stamp is Common.' : ''} {reply.second_try ? 'Second try, half points.' : ''}
            </p>
          ) : (
            <p className="mt-1 font-serif text-[16px] leading-snug font-semibold italic" style={{ color: level.colour }}>
              {level.verdict}
            </p>
          )}
        </div>
      </div>
      {children}
    </div>
  );
}

const TILES = 700; // the four squares of the map turn over first
const FLIGHT = 1350;

/** The stamp rises out of the map it has just coloured in, then is pressed into the passport and cancelled. */
function Ceremony({ stamp, country, ink }: { stamp: CountryArt['stamps'][number]; country: string; ink: string }) {
  const img = useRef<HTMLImageElement>(null);
  const [day] = useState(() => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }));
  const [state, setState] = useState<'waiting' | 'flying' | 'pressed'>(calm() ? 'pressed' : 'waiting');
  useEffect(() => {
    if (state !== 'waiting') return;
    // measured only now: on phones the keyboard has closed and everything has moved
    const t = setTimeout(() => {
      const map = document.querySelector('.map-grid')?.getBoundingClientRect();
      const to = img.current!.getBoundingClientRect();
      if (!map) return setState('pressed');
      setState('flying');
      const x = map.left + map.width / 2 - (to.left + to.width / 2);
      const y = map.top + map.height / 2 - (to.top + to.height / 2);
      const big = Math.max(1.15, (map.height * 0.92) / to.height);
      const over = (scale: number, turn: number) => `translate(${x}px, ${y}px) scale(${scale}) rotate(${turn}deg)`;
      img.current!
        .animate(
          [
            { transform: over(big * 0.4, -14), opacity: 0, easing: 'cubic-bezier(.2,1.4,.4,1)' },
            { transform: over(big, 3), opacity: 1, offset: 0.27, easing: 'ease-in-out' },
            { transform: over(big * 1.03, 1), offset: 0.55, easing: 'cubic-bezier(.5,0,.6,1)' },
            { transform: `translate(${x * 0.12}px, ${y * 0.12 - 14}px) scale(1.3) rotate(-7deg)`, offset: 0.87, easing: 'cubic-bezier(.6,0,1,.6)' },
            { transform: 'none' },
          ],
          { duration: FLIGHT },
        )
        .finished.then(() => {
          navigator.vibrate?.(14);
          setState('pressed');
        })
        .catch(() => {});
    }, TILES);
    return () => clearTimeout(t);
    // only once: the next states follow from this one
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className={`booked-slot ${state}`}>
      <img ref={img} data-won src={stamp.src} alt={`${stamp.name} stamp`} className="booked-stamp" />
      {state === 'pressed' && (
        <svg viewBox="0 0 120 80" aria-hidden="true" className="booked-mark" stroke={ink} fill="none">
          <circle cx="40" cy="40" r="37" strokeWidth="3" fill="#fffdfa" fillOpacity="0.86" />
          <circle cx="40" cy="40" r="28" strokeWidth="1.500" />
          <path d="M80 24q10-7 20 0t20 0M80 36q10-7 20 0t20 0M80 48q10-7 20 0t20 0M80 60q10-7 20 0t20 0" strokeWidth="2.500" />
          <text x="40" y="38" textAnchor="middle" fontSize={country.length > 5 ? 13 : 15} fontWeight="700" fill={ink} stroke="none" className="font-serif">
            {country}
          </text>
          <text x="40" y="52" textAnchor="middle" fontSize="10.500" fontWeight="700" fill={ink} stroke="none">
            {day}
          </text>
        </svg>
      )}
    </div>
  );
}

function Finished({ daily, run, dare, onMet, all, was }: { daily: Daily; run: Run; dare?: Dare | null; onMet: () => void; all: Explore | null; was: Stood | null }) {
  const [place, setPlace] = useState('');
  const [crest, setCrest] = useState('');
  const [met, setMet] = useState<Dare | null>(null);
  const [note, setNote] = useState('');
  const art = countryArt(daily.country_iso)!;

  // ready before it is needed: phones only open their share menu straight from a tap
  const [link, setLink] = useState(LINK);
  useEffect(() => {
    if (run.practice) return;
    makeDare(run.id)
      .then((code) => setLink(dareLink(code)))
      .catch(() => {});
  }, [run.id, run.practice]);
  async function challenge() {
    count('share');
    const text = dareText(daily, run, link);
    try {
      if (matchMedia('(pointer: coarse)').matches && navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        setNote('Challenge copied. Paste it in any chat.');
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setNote(link);
    }
  }

  // the friend whose link brought them here: from now on each sees the other on the Friends board
  useEffect(() => {
    if (!dare || run.practice) return;
    acceptDare(dare.code)
      .then((ok) => {
        if (ok) setMet(dare);
        onMet();
      })
      .catch(() => {}); // the dare stays on the device and is tried again after the next game
  }, [dare, run.practice, onMet]);

  useEffect(() => {
    if (run.practice) return;
    const line = daily.pack
      ? getPackResult(daily.country_iso, run.id).then((r) => {
          if (!r) return '';
          setCrest(r.crest);
          return r.beat_pct === null ? 'You’re the first to finish it.' : r.rank === 1 ? `Best score in ${daily.country} so far!` : `You beat ${r.beat_pct}% of travellers here.`;
        })
      : getRankings('today', 'rare').then((r) => {
          setCrest(r.crest);
          return !r.me ? '' : r.beat_pct === null ? 'You’re the first to finish today.' : r.me.rank === 1 ? 'Top of today’s ranking!' : `You beat ${r.beat_pct}% of today’s travellers.`;
        });
    line.then(setPlace).catch(() => {});
  }, [run.id, run.practice, daily.pack, daily.country_iso, daily.country]);

  const same = met && met.open && met.country_iso === daily.country_iso && met.pack === !!daily.pack;
  const so = all && !run.practice && land(all, daily.country_iso) ? { iso: daily.country_iso, all, game: 'rare' as const, got: run.points, was } : null;
  const perk = run.practice ? undefined : wonBy(run, daily.country_iso);
  return (
    <div className="complete">
      <div className="complete-top">
        <p className="ruled text-[17px]">{run.practice ? 'Just for fun' : 'Journey complete'}</p>
        <h1 className="font-serif text-[clamp(33px,9.6vw,58px)] leading-[1.06] font-bold text-balance">{run.score ? `${daily.country}, discovered.` : `${daily.country} keeps its secrets.`}</h1>
      </div>
      <div className="complete-map">
        <div className="perforated">
          <MapGrid art={art} explored={exploredBy(run)} />
        </div>
      </div>
      <div className="complete-side">
        <section aria-label="Your score" className="score">
          <p className="score-points">
            <strong>{run.points}</strong>
            <span>/ {outOf(daily)} points</span>
          </p>
          <div className="score-words">
            <p className="text-[19px] leading-tight font-bold">
              {run.score} of {daily.questions} right
            </p>
            <p className="min-h-6 text-[16px] leading-snug text-navy-soft" aria-live="polite">
              {run.practice ? 'This one doesn’t count towards your passport.' : place}
            </p>
            
          </div>
          <ol className="score-stamps">
            {run.questions.map((q, i) => (
              <li key={q.round} style={{ animationDelay: `${250 + i * 130}ms`, ['--ink' as string]: q.stamp ? INKS[q.stamp - 1] : undefined }} className={q.stamp ? 'lands' : 'none'}>
                {q.stamp ? (
                  <>
                    <div className="perforated">
                      <img src={art.stamps[q.stamp - 1].scene} alt="" />
                      <p>
                        <Stars level={q.stamp} />
                        <span>
                          {q.points}
                          <span className="sr-only"> points</span>
                        </span>
                      </p>
                    </div>
                    <b>{LEVELS[q.stamp - 1].name}</b>
                  </>
                ) : (
                  <span>Missed</span>
                )}
              </li>
            ))}
          </ol>
        </section>
        {same && <Versus dare={met} points={run.points} stamps={stampsInOrder(run)} crest={crest} />}
        {met && !same && <TextLink href="#/ranking/friends">You and {met.name} are now travel companions</TextLink>}
        {run.practice ? (
          <ButtonLink href="#/">Back to home</ButtonLink>
        ) : (
          <>
            {so ? (
              <>
                <Rise {...so} />
                <Onward {...so} />
              </>
            ) : (
              <ButtonLink href={at(daily, 'intro')}>More games in {daily.country}</ButtonLink>
            )}
            <div className="end-links">
              <TextLink href={at(daily, 'share')}>Share</TextLink>
              <button type="button" onClick={challenge}>
                {same ? 'Challenge them back' : 'Challenge a friend'}
              </button>
              <TextLink href={at(daily, 'intro')}>Back to {daily.country}</TextLink>
            </div>
            <p role="status" className="text-center text-[16px] font-semibold text-teal empty:hidden">
              {note}
            </p>
          </>
        )}
        {perk && (
          <a href={`#/perks/${perk.id}`} className="won-perk">
            <img src={perk.art} alt="" />
            <span>
              <span className="block font-serif text-[16px] italic">New perk, as an example</span>
              <span className="block font-serif text-[21px] leading-tight font-bold">{perk.title}</span>
              <span className="block text-[16px] font-bold text-red-deep underline underline-offset-4">See the offer</span>
            </span>
          </a>
        )}
      </div>
    </div>
  );
}

/** Below the result: the trail and what waits tomorrow. */
function After() {
  const [walk, setWalk] = useState<Walk | null>(null);
  const install = useInstall();
  useEffect(() => {
    getTrail().then(setWalk).catch(() => {});
  }, []);
  if (!walk) return null;
  return (
    <div className="after">
      {walk && (
        <div className="after-days">
          <Trail walk={walk} />
          <Tomorrow walk={walk} />
          {walk.days > 1 && !walk.saved && (
            <TextLink href="#/profile/settings" className="justify-self-center">
              Save your trail, so it’s safe if you change phones
            </TextLink>
          )}
          {install && (
            <Button outline onClick={install} className="min-h-12! text-[18px]!">
              Put Wayknown on your home screen
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
