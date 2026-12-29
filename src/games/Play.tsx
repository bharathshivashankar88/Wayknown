import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';

import { Button, Page, TextLink } from '../components/ui';
import { answerGame, openGame, type Explore, type GameId, type GameReply, type GameView } from '../lib/api';
import { slice } from './Country';
import { Ask, First } from './Help';
import { art, count, FULL, homeOf, land, nameOf, open } from './games';
import { Onward, Rise, stood, type Stood } from './Rise';
import './games.css';

type Id = Exclude<GameId, 'rare'>;
type Map = { west: number; north: number; k: number; scale: number; w: number; h: number; land: string; near: string };
const MAPS = import.meta.glob<{ default: Map }>('./maps/*.json');

/** What each game needs: the part on show, how it went once answered, and a way to answer. */
type Part = { view: GameView; reply: GameReply | null; busy: boolean; say: (answer: number | number[]) => void; children?: ReactNode };

type Props = { iso: string; id: Id; all: Explore; onDone: () => void };
export default function Game(p: Props) {
  const state = land(p.all, p.iso)?.games.find((g) => g.game === p.id)?.state;
  return (
    <First id={p.id} iso={p.iso} skip={state === 'going' || state === 'done'}>
      <Played {...p} />
    </First>
  );
}

/** One of the four newer games. The server holds the answers, the clock and the points. */
function Played({ iso, id, all, onDone }: Props) {
  const [view, setView] = useState<GameView | null>(null);
  const [reply, setReply] = useState<GameReply | null>(null);
  const [map, setMap] = useState<Map | null>(null);
  const [failed, setFailed] = useState<'open' | 'say' | null>(null);
  const [busy, setBusy] = useState(false);
  const started = useRef(false);
  const [was] = useState(() => stood(all, iso, id));

  const load = useCallback(async () => {
    setFailed(null);
    setBusy(true);
    try {
      const [v, m] = await Promise.all([openGame(iso, id), id === 'pinpoint' ? MAPS[`./maps/${iso}.json`]() : null]);
      if (m) setMap(m.default);
      setView(v);
      setReply(null);
    } catch {
      setFailed('open');
    }
    setBusy(false);
  }, [iso, id]);
  useEffect(() => {
    if (started.current) return;
    started.current = true; // a part's clock starts when it is asked for, so ask once
    void load();
  }, [load]);

  const say = async (answer: number | number[]) => {
    if (busy || !view) return;
    setBusy(true);
    setFailed(null);
    try {
      const r = await answerGame(view, answer);
      if (r.stale) {
        await load(); // answered already, in another window perhaps
        return;
      }
      if (r.again) setView(r.game);
      else setReply(r);
      if (r.game.finished) onDone();
    } catch {
      setFailed('say');
    }
    setBusy(false);
  };

  const marks = reply?.game.marks ?? view?.marks ?? [];
  if (view?.finished) return <Finished view={view} all={all} was={was} />;
  const Body = { pinpoint: Pinpoint, where: Where, table: LocalTable, time: TimeTraveller }[id];
  const points = reply?.points ?? 0;
  const over = reply?.game.finished;
  return (
    <Page right={<Marks marks={marks} total={view?.parts ?? 5} />} close={`#/c/${iso}`} className={`games game-${id}`}>
      <h1 className="game-name">
        <img src={art(id)} alt="" />
        {nameOf(id)}
        <Ask id={id} iso={iso} />
      </h1>
      {view?.show ? (
        <Body key={view.part} view={view} reply={reply} busy={busy} say={say} map={map}>
          <Outcome points={points} onward={() => (over ? setView(reply!.game) : void load())} last={!!over} busy={busy}>
            {said(id, reply, view)}
          </Outcome>
        </Body>
      ) : (
        !failed && (
          <p role="status" className="m-auto text-[18px] text-navy-soft">
            Unpacking the game…
          </p>
        )
      )}
      {failed && (
        <div role="alert" className="grid gap-3 text-center text-[17px]">
          <p>{failed === 'open' ? 'The game didn’t load. Check your connection.' : 'That didn’t reach us. Check your connection, then try once more.'}</p>
          {failed === 'open' && <Button onClick={() => void load()}>Try again</Button>}
        </div>
      )}
    </Page>
  );
}

/** How an answer went, and never what was missed */
function said(id: Id, r: GameReply | null, view: GameView) {
  if (!r) return null;
  if (id === 'pinpoint') return r.spot ? 'Right on the spot.' : `${count(r.km ?? 0)} km away, somewhere on that ring.`;
  if (id === 'where') return r.points ? (r.points === 20 ? 'Through all that mist!' : 'Well spotted.') : 'This place keeps its secret.';
  if (id === 'table') return ['Send it back to the kitchen.', 'One of the two. The other one got away.', 'You could run this kitchen.'][r.right?.length ?? 0];
  const held = r.right?.length ?? 0;
  return held === view.parts ? 'All five in their place.' : `${held} of 5 in their place.`;
}

/** Little stamps: how each part of a game went */
const Marks = ({ marks, total }: { marks: number[]; total: number }) => (
  <span role="img" aria-label={`${marks.length} of ${total} played, ${marks.reduce((a, b) => a + b, 0)} points`} className="parts-done">
    {Array.from({ length: total }, (_, i) => (
      <i key={i} data-got={marks[i] === undefined ? undefined : marks[i] >= 16 ? 'most' : marks[i] ? 'some' : 'none'} data-now={i === marks.length} />
    ))}
  </span>
);

function Outcome({ points, children, onward, last, busy }: { points: number; children: ReactNode; onward: () => void; last: boolean; busy: boolean }) {
  const go = useRef<HTMLButtonElement>(null);
  useEffect(() => go.current?.focus({ preventScroll: true }), []);
  return (
    <div className="outcome arrives">
      <p role="status">
        <b className={points ? '' : 'none'}>{points ? `+${points}` : '0'}</b>
        <span>{children}</span>
      </p>
      <Button ref={go} disabled={busy} onClick={onward}>
        {last ? 'See your score' : busy ? 'Unpacking…' : 'Next'}
      </Button>
    </div>
  );
}

/** The end of a game is what people remember: how it went, what it did for the country, and one way on. */
function Finished({ view, all, was }: { view: GameView; all: Explore; was: Stood | null }) {
  const { country_iso: iso, country, game } = view;
  const got = view.points ?? 0;
  const there = open(land(all, iso)!.games);
  const part = there.findIndex((g) => g.game === game);
  const so = { iso, all, game, got, was };
  return (
    <Page right={<Marks marks={view.marks} total={view.parts} />} close={homeOf(iso, all)} className="games">
      <div className="game-end">
        <p className="ruled text-[17px]">
          {nameOf(game)}, {country}
        </p>
        <p className="reveal-score">
          <strong>{got}</strong> / {FULL} points
        </p>
        <p className="font-serif text-[clamp(22px,6vw,30px)] leading-tight font-bold text-balance">{got >= 80 ? 'You’ve been here before, haven’t you?' : got >= 40 ? 'A good day’s travelling.' : 'Every traveller gets lost sometimes.'}</p>
        <div className="part-back" style={slice(iso, part, there.length)} role="img" aria-label="This part of the postcard is in colour" />
        <Rise {...so} />
        <Onward {...so} />
        <div className="end-links">
          <TextLink href={`${homeOf(iso, all)}/score`}>Share</TextLink>
          <TextLink href={homeOf(iso, all)}>Back to {country}</TextLink>
        </div>
      </div>
    </Page>
  );
}

/* Pinpoint */

const within = (v: number, max: number) => Math.max(6, Math.min(max - 6, v));
const KM = 111.195; // in one degree of latitude

function Pinpoint({ view, reply, busy, say, map, children }: Part & { map: Map | null }) {
  const [pin, setPin] = useState<[number, number] | null>(null);
  const sheet = useRef<SVGSVGElement>(null);
  if (!map) return null;
  const { w, h, west, north, k, scale } = map;
  const put = (e: PointerEvent) => {
    if (reply || busy || (e.type === 'pointermove' && !e.buttons)) return;
    const box = sheet.current!.getBoundingClientRect();
    setPin([within(((e.clientX - box.left) / box.width) * w, w), within(((e.clientY - box.top) / box.height) * h, h)]);
  };
  const nudge = (e: KeyboardEvent) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!step || reply) return;
    e.preventDefault();
    const by = e.shiftKey ? 40 : 8;
    const [x, y] = pin ?? [w / 2, h / 2];
    setPin([within(x + step[0] * by, w), within(y + step[1] * by, h)]);
  };
  // the ring is as wide as the distance, at the pin's own latitude
  const lat = pin ? north - pin[1] / scale : 0;
  const ry = ((reply?.km ?? 0) / KM) * scale;
  return (
    <>
      <p className="ask">{view.show!.ask}</p>
      <svg
        ref={sheet}
        viewBox={`0 0 ${w} ${h}`}
        role="application"
        aria-label={`Map of ${view.country}. Tap to drop your pin, or move it with the arrow keys`}
        tabIndex={0}
        onKeyDown={nudge}
        onPointerDown={put}
        onPointerMove={put}
        className="pin-map"
        style={{ width: `min(100%, calc((100dvh - 330px) * ${(w / h).toFixed(3)}))` }}
      >
        <defs>
          <pattern id="sea" width="46" height="18" patternUnits="userSpaceOnUse">
            <path d="M0 10q11.500-8 23 0t23 0" fill="none" stroke="#fff" strokeOpacity=".22" strokeWidth="1.600" />
          </pattern>
        </defs>
        <rect width={w} height={h} fill="#5fa3a6" />
        <rect width={w} height={h} fill="url(#sea)" />
        <path d={map.near} fill="#cdc9a6" fillRule="evenodd" />
        <path d={map.land} fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="11" strokeLinejoin="round" />
        <path d={map.land} fill="#f1e3b4" fillRule="evenodd" stroke="#a9781f" strokeWidth="2.200" strokeLinejoin="round" />
        {reply && pin && !reply.spot && <ellipse cx={pin[0]} cy={pin[1]} rx={(ry * k) / Math.cos((lat * Math.PI) / 180)} ry={ry} className="ring" />}
        {pin && (
          <g transform={`translate(${pin[0]} ${pin[1]})`} className="pin">
            <ellipse rx="13" ry="5" fill="#102b40" opacity=".3" />
            <path d="M0 0C-6-20-25-30-25-50a25 25 0 1 1 50 0C25-30 6-20 0 0z" fill="#cb2919" stroke="#fff" strokeWidth="3" />
            <circle cy="-50" r="9.500" fill="#fff" />
          </g>
        )}
      </svg>
      {reply ? (
        children
      ) : (
        <div className="outcome">
          <p className="hint">{pin ? 'Drag the pin until it feels right.' : 'Tap the map to drop your pin.'}</p>
          <Button disabled={!pin || busy} onClick={() => say([north - pin![1] / scale, west + pin![0] / scale / k])}>
            {busy ? 'Measuring…' : 'Pin it here'}
          </Button>
        </div>
      )}
    </>
  );
}

/* Where in the World? The mist clears by itself, one step every four seconds, and one step for a wrong guess. */

function Where({ view, reply, busy, say, children }: Part) {
  const { src, options } = view.show!;
  const [born] = useState(() => Date.now() - (view.waited ?? 0) * 1000);
  const [now, setNow] = useState(born);
  const [picked, setPicked] = useState<number | null>(null);
  useEffect(() => {
    if (reply) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [reply]);
  // the same sum as the server's, which allows two seconds for the picture to arrive
  const step = Math.min(4, Math.floor(Math.max(0, (now - born) / 1000 - 2) / 4));
  const won = !!reply?.points;
  return (
    <>
      <p className="ask">Which place in {view.country} is this?</p>
      <div className="misted">
        <img src={art(src!)} alt={won ? options![picked!] : `A painted place in ${view.country}, still partly in the mist`} data-step={won ? 5 : step} />
        {!reply && <span className="worth">{(20 - step * 4) / (view.tries + 1)} points</span>}
      </div>
      {reply ? (
        <>
          {won && <p className="ask text-center">{options![picked!]}</p>}
          {children}
        </>
      ) : (
        <div className="outcome">
          <div className="choices">
            {options!.map((o, i) => (
              <button
                key={o}
                type="button"
                disabled={busy || view.held.includes(i)}
                data-sent={busy && picked === i}
                onClick={() => {
                  setPicked(i);
                  say(i);
                }}
              >
                {o}
              </button>
            ))}
          </div>
          <p role="status" className="hint">
            {busy ? 'Looking through the mist…' : view.tries ? 'Not that one. One more try, for half the points.' : 'The sooner you know, the more it’s worth.'}
          </p>
        </div>
      )}
    </>
  );
}

/* Local Table */

function LocalTable({ view, reply, busy, say, children }: Part) {
  const { name, about, options } = view.show!;
  const [picked, setPicked] = useState<number[]>([]);
  const toggle = (i: number) => setPicked(picked.includes(i) ? picked.filter((x) => x !== i) : [...picked.slice(-1), i]);
  return (
    <>
      <div className="dish">
        <p>{about}</p>
        <h2>{name}</h2>
      </div>
      <p className="ask">Pick two things that go in it.</p>
      <div className="choices long">
        {options!.map((o, i) => (
          <button key={o} type="button" aria-pressed={picked.includes(i)} disabled={!!reply || busy} data-was={reply && picked.includes(i) ? (reply.right?.includes(i) ? 'right' : 'wrong') : undefined} onClick={() => toggle(i)}>
            {o}
          </button>
        ))}
      </div>
      {reply ? (
        children
      ) : (
        <div className="outcome">
          <Button disabled={picked.length < 2 || busy} onClick={() => say(picked)}>
            {busy ? 'Tasting…' : 'Serve it'}
          </Button>
        </div>
      )}
    </>
  );
}

/* Time Traveller: five moments, two tries; the second is worth half */

function TimeTraveller({ view, reply, busy, say, children }: Part) {
  const moments = view.show!.moments!;
  // the place given to each moment, as they stand on the page
  const [places, setPlaces] = useState<(number | null)[]>(() => moments.map(() => null));
  const fixed = (i: number) => view.tries > 0 && view.held.includes(i);
  const [turn, setTurn] = useState(view.tries);
  if (turn !== view.tries) {
    // the first try has been checked: what was wrong comes off the line
    setTurn(view.tries);
    setPlaces(places.map((p, i) => (view.held.includes(i) ? p : null)));
  }
  // back after leaving in the middle: the places of the right ones are gone from the page, so the line starts again
  const lost = view.tries > 0 && view.held.some((i) => places[i] === null);
  const tap = (i: number) => {
    if (places[i] !== null) return setPlaces(places.map((p, j) => (j === i ? null : p)));
    const free = [0, 1, 2, 3, 4].find((p) => !places.includes(p));
    if (free !== undefined) setPlaces(places.map((p, j) => (j === i ? free : p)));
  };
  return (
    <>
      <p className="ask">Tap the moments in order, earliest first.</p>
      <ol className="moments">
        {moments.map((m, i) => {
          const right = reply ? reply.right?.includes(i) : fixed(i) && !lost;
          return (
            <li key={m}>
              <button type="button" onClick={() => tap(i)} disabled={right || !!reply || busy} data-was={right ? 'right' : reply ? 'wrong' : undefined} aria-pressed={places[i] !== null}>
                <b aria-label={places[i] === null ? 'Not placed' : `Place ${places[i]! + 1}`}>{places[i] === null ? '' : places[i]! + 1}</b>
                {m}
              </button>
            </li>
          );
        })}
      </ol>
      {reply ? (
        children
      ) : (
        <div className="outcome">
          <p role="status" className="hint">
            {view.tries ? (lost ? 'Second try. Set the whole line again.' : `${view.held.length} right. Place the others again, for half the points.`) : 'Tap a moment again to take it back.'}
          </p>
          <Button disabled={places.includes(null) || busy} onClick={() => say(places as number[])}>
            {busy ? 'Checking…' : 'Set the clock'}
          </Button>
        </div>
      )}
    </>
  );
}
