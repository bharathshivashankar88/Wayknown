import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';

import { Button, ButtonLink, Page, TextLink } from '../components/ui';
import { art, DISHES, finish, FULL, GAMES, MOMENTS, PAINTINGS, PLACES, SHUFFLED, sum, type Id } from './games';
import japan from './japan.json';

type Next = { next?: { name: string; href: string } };

/** Five little stamps: how each part of a game went */
const Marks = ({ marks, total = 5 }: { marks: number[]; total?: number }) => (
  <span role="img" aria-label={`Part ${Math.min(marks.length + 1, total)} of ${total}, ${sum(marks)} points`} className="marks">
    {Array.from({ length: total }, (_, i) => (
      <i key={i} data-got={marks[i] === undefined ? undefined : marks[i] >= 40 ? 'most' : marks[i] ? 'some' : 'none'} data-now={i === marks.length} />
    ))}
  </span>
);

const Shell = ({ id, marks, children }: { id: Id; marks: number[]; children: ReactNode }) => (
  <Page right={<Marks marks={marks} />} className={`expedition game-${id}`}>
    <h1 className="game-name">
      <img src={art(id)} alt="" />
      {GAMES.find((g) => g.id === id)!.name}
    </h1>
    {children}
  </Page>
);

/** The end of a game. It never tells what the player missed. */
function Finished({ id, marks, next }: { id: Id; marks: number[] } & Next) {
  const got = sum(marks);
  const part = GAMES.findIndex((g) => g.id === id);
  return (
    <Page right={<Marks marks={marks} />} className="expedition">
      <div className="game-end">
        <p className="ruled text-[17px]">{GAMES[part].name}</p>
        <p className="reveal-score">
          <strong>{got}</strong> / {FULL} points
        </p>
        <p className="font-serif text-[clamp(22px,6vw,30px)] leading-tight font-bold">{got >= 200 ? 'You’ve been here before, haven’t you?' : got >= 100 ? 'A good day’s travelling.' : 'Every traveller gets lost sometimes.'}</p>
        <div className="part-back" style={{ backgroundImage: `url(${art('jp-wide')})`, backgroundPosition: `${part * 25}% 0` }} role="img" aria-label="One more part of the postcard is back in colour" />
        <ButtonLink href={next?.href ?? '#/expedition/stamp'}>{next ? `Next: ${next.name}` : 'Reveal your stamp'}</ButtonLink>
        <TextLink href="#/expedition">See the postcard</TextLink>
      </div>
    </Page>
  );
}

/** Counts through a game's five parts and hands in the result once */
function useParts(id: Id) {
  const [marks, setMarks] = useState<number[]>([]);
  const [part, setPart] = useState(0);
  const settle = (points: number) => setMarks((m) => (m.length > part ? m : [...m, points]));
  const onward = () => {
    if (part === 4) finish(id, marks);
    setPart(part + 1);
  };
  return { marks, part, settled: marks.length > part, settle, onward, over: part > 4 };
}

const Outcome = ({ points, children, onward, last }: { points: number; children: ReactNode; onward: () => void; last: boolean }) => {
  const go = useRef<HTMLButtonElement>(null);
  useEffect(() => go.current?.focus({ preventScroll: true }), []);
  return (
    <div className="outcome arrives">
      <p role="status">
        <b className={points ? '' : 'none'}>{points ? `+${points}` : '0'}</b>
        <span>{children}</span>
      </p>
      <Button ref={go} onClick={onward}>
        {last ? 'See your score' : 'Next'}
      </Button>
    </div>
  );
};

/* Pinpoint */

const { w, h, west, north, k, scale } = japan;
const xy = ([lat, lon]: readonly [number, number]) => [(lon - west) * k * scale, (north - lat) * scale] as const;
/** Straight-line distance over the globe, in km */
const away = ([x, y]: readonly [number, number], at: readonly [number, number]) => {
  const rad = Math.PI / 180;
  const lat = north - y / scale;
  const lon = west + x / k / scale;
  const a = Math.sin(((at[0] - lat) * rad) / 2) ** 2 + Math.cos(lat * rad) * Math.cos(at[0] * rad) * Math.sin(((at[1] - lon) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
};
const forKm = (km: number) => (km <= 40 ? 50 : km <= 90 ? 40 : km <= 160 ? 30 : km <= 260 ? 20 : km <= 450 ? 10 : 0);
const within = (v: number, max: number) => Math.max(6, Math.min(max - 6, v));

export function Pinpoint({ next }: Next) {
  const { marks, part, settled, settle, onward, over } = useParts('pinpoint');
  const [pin, setPin] = useState<[number, number] | null>(null);
  const map = useRef<SVGSVGElement>(null);
  if (over) return <Finished id="pinpoint" marks={marks} next={next} />;
  const place = PLACES[part];
  const km = pin && Math.round(away(pin, place.at));
  const put = (e: PointerEvent) => {
    if (settled || (e.type === 'pointermove' && !e.buttons)) return;
    const box = map.current!.getBoundingClientRect();
    setPin([within(((e.clientX - box.left) / box.width) * w, w), within(((e.clientY - box.top) / box.height) * h, h)]);
  };
  const nudge = (e: KeyboardEvent) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!step || settled) return;
    e.preventDefault();
    const by = e.shiftKey ? 40 : 8;
    const [x, y] = pin ?? [w / 2, h / 2];
    setPin([within(x + step[0] * by, w), within(y + step[1] * by, h)]);
  };
  const spot = xy(place.at);
  return (
    <Shell id="pinpoint" marks={marks}>
      <p className="ask">{place.ask}</p>
      <svg ref={map} viewBox={`0 0 ${w} ${h}`} role="application" aria-label="Map of Japan. Tap to drop your pin, or move it with the arrow keys" tabIndex={0} onKeyDown={nudge} onPointerDown={put} onPointerMove={put} className="pin-map">
        <defs>
          <pattern id="sea" width="46" height="18" patternUnits="userSpaceOnUse">
            <path d="M0 10q11.500-8 23 0t23 0" fill="none" stroke="#fff" strokeOpacity=".22" strokeWidth="1.600" />
          </pattern>
        </defs>
        <rect width={w} height={h} fill="#5fa3a6" />
        <rect width={w} height={h} fill="url(#sea)" />
        <path d={japan.near} fill="#e6d9bb" fillOpacity=".6" />
        <path d={japan.land} fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="11" strokeLinejoin="round" />
        <path d={japan.land} fill="#f1e3b4" stroke="#a9781f" strokeWidth="2.200" strokeLinejoin="round" />
        {settled && pin && km! > 40 && <circle cx={pin[0]} cy={pin[1]} r={Math.hypot(pin[0] - spot[0], pin[1] - spot[1])} className="ring" />}
        {pin && (
          <g transform={`translate(${pin[0]} ${pin[1]})`} className="pin">
            <ellipse rx="13" ry="5" fill="#102b40" opacity=".3" />
            <path d="M0 0C-6-20-25-30-25-50a25 25 0 1 1 50 0C25-30 6-20 0 0z" fill="#cb2919" stroke="#fff" strokeWidth="3" />
            <circle cy="-50" r="9.500" fill="#fff" />
          </g>
        )}
      </svg>
      {settled ? (
        <Outcome points={marks[part]} onward={() => (setPin(null), onward())} last={part === 4}>
          {km! <= 40 ? 'Right on the spot.' : `${km!.toLocaleString('en-IN')} km away, somewhere on that ring.`}
        </Outcome>
      ) : (
        <div className="outcome">
          <p className="hint">{pin ? 'Drag the pin until it feels right.' : 'Tap the map to drop your pin.'}</p>
          <Button disabled={!pin} onClick={() => settle(forKm(away(pin!, place.at)))}>
            Pin it here
          </Button>
        </div>
      )}
    </Shell>
  );
}

/* Where in the World? */

const EVERY = 4000;
export function Where({ next }: Next) {
  const { marks, part, settled, settle, onward, over } = useParts('where');
  const [step, setStep] = useState(0); // how far the mist has cleared, 0 to 4
  const [wrong, setWrong] = useState<number[]>([]);
  const [ready, setReady] = useState(false); // the picture has arrived: only then does the mist start to clear
  useEffect(() => {
    if (!ready || settled || step >= 4) return;
    const t = setTimeout(() => setStep(step + 1), EVERY);
    return () => clearTimeout(t);
  }, [ready, settled, step]);
  if (over) return <Finished id="where" marks={marks} next={next} />;
  const p = PAINTINGS[part];
  const worth = 50 - step * 10;
  const say = (i: number) => {
    if (i === p.right) return settle(worth);
    setWrong([...wrong, i]);
    if (wrong.length) settle(0);
    else setStep(Math.min(4, step + 1));
  };
  const won = settled && marks[part] > 0;
  return (
    <Shell id="where" marks={marks}>
      <p className="ask">Which place in Japan is this?</p>
      <div className="misted">
        <img key={p.src} src={art(p.src)} onLoad={() => setReady(true)} alt={won ? p.options[p.right] : 'A painted place in Japan, still partly in the mist'} data-step={won ? 5 : step} />
        {!settled && <span className="worth">{worth} points</span>}
      </div>
      {settled ? (
        <Outcome points={marks[part]} last={part === 4} onward={() => (setStep(0), setWrong([]), setReady(false), onward())}>
          {won ? `${p.options[p.right]}. ${marks[part] === 50 ? 'Through all that mist!' : 'Well spotted.'}` : 'This place keeps its secret.'}
        </Outcome>
      ) : (
        <div className="outcome">
          <div className="choices">
            {p.options.map((o, i) => (
              <button key={o} type="button" disabled={wrong.includes(i)} onClick={() => say(i)}>
                {o}
              </button>
            ))}
          </div>
          <p role="status" className="hint">
            {wrong.length ? 'Not that one. One more try.' : 'The sooner you know, the more it’s worth.'}
          </p>
        </div>
      )}
    </Shell>
  );
}

/* Local Table */

export function LocalTable({ next }: Next) {
  const { marks, part, settled, settle, onward, over } = useParts('table');
  const [picked, setPicked] = useState<number[]>([]);
  if (over) return <Finished id="table" marks={marks} next={next} />;
  const dish = DISHES[part];
  const right = picked.filter((i) => dish.right.includes(i)).length;
  const toggle = (i: number) => setPicked(picked.includes(i) ? picked.filter((x) => x !== i) : [...picked.slice(-1), i]);
  return (
    <Shell id="table" marks={marks}>
      <div className="dish">
        <img src={art('table')} alt="" />
        <p>{dish.about}</p>
        <h2>{dish.name}</h2>
      </div>
      <p className="ask">Pick two things that go in it.</p>
      <div className="choices long">
        {dish.options.map((o, i) => (
          <button key={o} type="button" aria-pressed={picked.includes(i)} disabled={settled} data-was={settled && picked.includes(i) ? (dish.right.includes(i) ? 'right' : 'wrong') : undefined} onClick={() => toggle(i)}>
            {o}
          </button>
        ))}
      </div>
      {settled ? (
        <Outcome points={marks[part]} last={part === 4} onward={() => (setPicked([]), onward())}>
          {['Send it back to the kitchen.', 'One of the two. Nearly there.', 'You could run this kitchen.'][right]}
        </Outcome>
      ) : (
        <div className="outcome">
          <Button disabled={picked.length < 2} onClick={() => settle(right * 25)}>
            Serve it
          </Button>
        </div>
      )}
    </Shell>
  );
}

/* Time Traveller: one line of five moments, two tries; the second is worth half */

export function TimeTraveller({ next }: Next) {
  const [line, setLine] = useState<(number | null)[]>([null, null, null, null, null]);
  const [marks, setMarks] = useState<(number | null)[]>([null, null, null, null, null]);
  const [turn, setTurn] = useState(1);
  const [over, setOver] = useState(false);
  const final = marks.map((m) => m ?? 0);
  if (over) return <Finished id="time" marks={final} next={next} />;
  const done = turn > 2;
  const full = line.every((x) => x !== null);
  const tap = (m: number) => {
    const at = line.indexOf(m);
    if (at >= 0) return marks[at] === null && setLine(line.map((x, i) => (i === at ? null : x)));
    const free = line.indexOf(null);
    if (free >= 0) setLine(line.map((x, i) => (i === free ? m : x)));
  };
  const check = () => {
    const now = marks.map((m, i) => m ?? (line[i] === i ? 50 / turn : null));
    setMarks(now);
    const all = now.every((m) => m !== null);
    if (turn === 1 && !all) setLine(line.map((x, i) => (now[i] === null ? null : x)));
    setTurn(all ? 3 : turn + 1);
  };
  const held = marks.filter((m) => m !== null).length;
  return (
    <Page right={<Marks marks={done ? final : []} />} className="expedition game-time">
      <h1 className="game-name">
        <img src={art('time')} alt="" />
        Time Traveller
      </h1>
      <p className="ask">Tap the moments in order, earliest first.</p>
      <ol className="moments">
        {SHUFFLED.map((m) => {
          const at = line.indexOf(m);
          const right = at >= 0 && marks[at] !== null;
          return (
            <li key={m}>
              <button type="button" onClick={() => tap(m)} disabled={right || done} data-was={right ? 'right' : done ? 'wrong' : undefined} aria-pressed={at >= 0}>
                <b aria-label={at >= 0 ? `Place ${at + 1}` : 'Not placed'}>{at >= 0 ? at + 1 : ''}</b>
                {MOMENTS[m]}
              </button>
            </li>
          );
        })}
      </ol>
      {done ? (
        <Outcome points={sum(final)} last onward={() => (finish('time', final), setOver(true))}>
          {held === 5 ? 'All five in their place.' : `${held} of 5 in their place.`}
        </Outcome>
      ) : (
        <div className="outcome">
          <p role="status" className="hint">
            {turn === 2 ? `${held} right. Place the others again, for half the points.` : 'Tap a moment again to take it back.'}
          </p>
          <Button disabled={!full} onClick={check}>
            Set the clock
          </Button>
        </div>
      )}
    </Page>
  );
}
