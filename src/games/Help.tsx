import { useEffect, useRef, useState, type ReactNode } from 'react';

import { HowToPlay } from '../components/HowToPlay';
import { Button, Page } from '../components/ui';
import type { GameId } from '../lib/api';
import { countryArt } from '../lib/countries';
import { art, GAMES, nameOf, wide } from './games';

type Guide = { picture: ReactNode; steps: string[]; points: [what: string, points: string][]; note: string };

/** The four newer games, each in one picture, three steps and its points. The examples are never real questions. */
const GUIDES: Record<Exclude<GameId, 'rare'>, Guide> = {
  pinpoint: {
    picture: (
      <svg viewBox="0 0 320 170" role="img" aria-label="A pin on a map, with rings around the right spot. The closer the ring, the more points." className="guide-map">
        <rect width="320" height="170" fill="#5fa3a6" />
        <path d="M-10 60C40 20 70 52 118 26S210 2 250 22s90 6 90 6V180H-10z" fill="#f1e3b4" stroke="#a9781f" strokeWidth="2" />
        <g fill="none" stroke="#126d70" strokeWidth="1.800">
          {[24, 46, 70, 96].map((r) => (
            <circle key={r} cx="150" cy="96" r={r} strokeDasharray={r > 24 ? '5 5' : undefined} fill={r === 24 ? 'rgb(18 109 112 / 0.18)' : undefined} />
          ))}
        </g>
        <circle cx="150" cy="96" r="5" fill="#126d70" />
        <g fontFamily="var(--font-serif)" fontWeight="700" fontSize="15" fill="#102b40" textAnchor="middle">
          <text x="150" y="86">50</text>
          <text x="150" y="65">40</text>
          <text x="150" y="42">30</text>
          <text x="150" y="17">20</text>
        </g>
        <path d="M184 118c-5-15-19-23-19-38a19 19 0 1 1 38 0c0 15-14 23-19 38z" fill="#cb2919" stroke="#fff" strokeWidth="2.400" />
        <circle cx="184" cy="80" r="7" fill="#fff" />
      </svg>
    ),
    steps: ['Read the name of a place.', 'Tap the map where you think it is. Drag the pin to move it.', 'Press “Pin it here”. Five places in a game.'],
    points: [
      ['Right on the spot', '50'],
      ['A little way off', '40 to 10'],
      ['Far away', '0'],
    ],
    note: 'There’s no clock. Take your time.',
  },
  where: {
    picture: (
      <div role="img" aria-label="The same painting three times: in thick mist for 50 points, clearer for 30, clear for 10." className="guide-mist">
        {[
          ['50', 7],
          ['30', 3],
          ['10', 0],
        ].map(([points, blur]) => (
          <span key={points}>
            <i style={{ backgroundImage: `url(${wide('IN')})`, filter: `blur(${blur}px) saturate(${blur ? 0.7 : 1})` }} />
            <b>{points}</b>
          </span>
        ))}
      </div>
    ),
    steps: ['A painting hides in the mist, and the mist slowly clears.', 'Choose the right name from four.', 'The sooner you answer, the more it’s worth.'],
    points: [
      ['In the first six seconds', '50'],
      ['Every four seconds after that', '10 less'],
      ['On your second try', 'half'],
    ],
    note: 'The clock starts with each painting.',
  },
  table: {
    picture: (
      <div className="guide-dish">
        <p>
          What goes into <b>pancakes</b>?
        </p>
        <ul>
          {['Flour', 'Olives', 'Milk', 'Seaweed'].map((x, i) => (
            <li key={x} data-on={i % 2 === 0}>
              {x}
            </li>
          ))}
        </ul>
      </div>
    ),
    steps: ['You get the name of a local dish.', 'Pick the two things that go into it.', 'Press “Serve it”. Five dishes in a game.'],
    points: [
      ['Both right', '50'],
      ['One right', '10'],
      ['Neither', '0'],
    ],
    note: 'There’s no clock. Taste it in your mind first.',
  },
  time: {
    picture: (
      <ol className="guide-time">
        {[
          ['2', 'The first photograph'],
          ['1', 'The printing press'],
          ['3', 'The first email'],
        ].map(([n, x]) => (
          <li key={n}>
            <b>{n}</b>
            {x}
          </li>
        ))}
      </ol>
    ),
    steps: ['Five moments from a country’s past, all mixed up.', 'Tap them in order, the earliest first. Tap again to take one back.', 'Press “Set the clock”. If some are wrong, you can try once more.'],
    points: [
      ['Each one in its place', '50'],
      ['Put right on your second try', '25'],
    ],
    note: 'There’s no clock, whatever the button says.',
  },
};

/** How one game works. Rare Finds has its own, longer one. */
export function Guide({ id, iso }: { id: GameId; iso: string }) {
  if (id === 'rare') return <HowToPlay art={countryArt(iso) ?? countryArt('JP')!} />;
  const g = GUIDES[id];
  return (
    <div className="guide">
      <div className="guide-pic">{g.picture}</div>
      <ol className="guide-steps">
        {g.steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      <div>
        <table className="guide-points">
          <caption>Points</caption>
          <tbody>
            {g.points.map(([what, points]) => (
              <tr key={what}>
                <th scope="row">{what}</th>
                <td>{points}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-[16px] text-navy-soft">{g.note}</p>
      </div>
    </div>
  );
}

/** All five, one at a time */
export function Guides({ iso }: { iso: string }) {
  const [id, setId] = useState<GameId>('rare');
  return (
    <div className="guides">
      <div role="group" aria-label="Which game?" className="guide-tabs">
        {GAMES.map((g) => (
          <button key={g.id} type="button" aria-pressed={id === g.id} onClick={() => setId(g.id)}>
            <img src={art(g.id)} alt="" />
            {g.name}
          </button>
        ))}
      </div>
      <Guide key={id} id={id} iso={iso} />
    </div>
  );
}

/** A small question mark that explains the game beside it */
export function Ask({ id, iso, words }: { id: GameId; iso: string; /** written out, instead of the mark */ words?: boolean }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open) box.current?.showModal();
  }, [open]);
  return (
    <>
      <button type="button" className={words ? 'ask-words' : 'ask-mark'} aria-label={`How to play ${nameOf(id)}`} onClick={() => setOpen(true)}>
        {words ? 'How to play' : <span>?</span>}
      </button>
      {open && (
        <dialog ref={box} aria-label={`How to play ${nameOf(id)}`} onClose={() => setOpen(false)} onClick={(e) => e.target === box.current && box.current.close()} className="guide-box">
          <div>
            <h2>
              <img src={art(id)} alt="" />
              {nameOf(id)}
            </h2>
            <Guide id={id} iso={iso} />
            <div className="guide-shut">
              <Button onClick={() => box.current?.close()}>Got it</Button>
            </div>
          </div>
        </dialog>
      )}
    </>
  );
}

const key = (id: GameId) => `roamly:knows:${id}`;
const knows = (id: GameId) => {
  try {
    return localStorage.getItem(key(id)) === '1';
  } catch {
    return false;
  }
};

/** The first time a game is opened on this device, how it works comes first, and no clock runs until the player is ready. */
export function First({ id, iso, skip, children }: { id: GameId; iso: string; /** in the middle of it already */ skip?: boolean; children: ReactNode }) {
  const [ready, setReady] = useState(() => skip || knows(id));
  if (ready) return children;
  const go = () => {
    try {
      localStorage.setItem(key(id), '1');
    } catch {
      // a private window: they see it again next time
    }
    window.scrollTo(0, 0);
    setReady(true);
  };
  return (
    <Page className="games">
      <div className="first">
        <h1>
          <img src={art(id)} alt="" />
          {nameOf(id)}
        </h1>
        <Guide id={id} iso={iso} />
        <div className="guide-shut">
          <Button onClick={go}>I’m ready</Button>
        </div>
      </div>
    </Page>
  );
}
