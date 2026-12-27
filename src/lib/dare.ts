import { useCallback, useEffect, useState } from 'react';

import { getDare, type Dare } from './api';
import { DEMO, LINK } from './brand';

/** A dare's link, #/d/code, brings a friend to the same questions. It waits on their device until they have played. */
const KEY = DEMO ? 'roamly-demo:dare' : 'roamly:dare';
export const dareLink = (code: string) => `${LINK}${DEMO ? '?demo' : ''}#/d/${code}`;

const read = () => {
  try {
    return localStorage.getItem(KEY) ?? '';
  } catch {
    return '';
  }
};
const write = (code: string) => {
  try {
    if (code) localStorage.setItem(KEY, code);
    else localStorage.removeItem(KEY);
  } catch {
    // private windows: the dare lasts until the page is closed
  }
};

/** The dare waiting for this player. `undefined` while it is being looked up. */
export function useDare(route: string) {
  const linked = route.startsWith('/d/') ? route.slice(3).replace(/[^a-z0-9]/gi, '').slice(0, 24) : '';
  const [code, setCode] = useState(read);
  const [dare, setDare] = useState<Dare | null | undefined>(code || linked ? undefined : null);
  const wanted = linked || code;
  useEffect(() => {
    if (!wanted) return;
    let gone = false;
    getDare(wanted)
      .then((d) => {
        if (gone) return;
        const real = d && !d.mine ? d : null;
        write(real ? wanted : '');
        setCode(real ? wanted : '');
        setDare(real);
      })
      .catch(() => !gone && setDare(null));
    return () => {
      gone = true;
    };
  }, [wanted]);
  /** Met already: not kept for the next visit, but still shown on this page */
  const forget = useCallback(() => write(''), []);
  const settle = useCallback(() => {
    write('');
    setCode('');
    setDare(null);
  }, []);
  return { dare, settle, forget };
}

/** One square for each question, in the colours of the stamps. Gives nothing away. */
const SQUARES = ['⬛', '⬜', '🟩', '🟦', '🟪', '🟨'];
export const squares = (stamps: (number | null)[]) => stamps.map((s) => SQUARES[s ?? 0]).join('');
export const flagEmoji = (iso: string) => String.fromCodePoint(...[...iso].map((c) => 0x1f1a5 + c.charCodeAt(0)));
