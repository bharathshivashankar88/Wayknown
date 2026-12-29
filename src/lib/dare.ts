import { useCallback, useEffect, useState } from 'react';

import { getDare, stampsInOrder, type Daily, type Dare, type Run } from './api';
import { BRAND, DEMO, LINK } from './brand';
import { LEVELS } from './countries';

/** A dare's link, #/d/code, brings a friend to the same questions. It waits on their device until they have played. */
const KEY = DEMO ? 'wayknown-demo:dare' : 'wayknown:dare';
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
/** What a game is out of: 20 a question. */
export const outOf = (daily: Daily) => daily.questions * 20;
/** The message a friend gets. It shows how rare the answers were, and never what they were. */
export function dareText(daily: Daily, run: Run, link: string) {
  const stamps = stampsInOrder(run);
  const rare = [5, 4, 3].flatMap((n) => {
    const count = stamps.filter((s) => s === n).length;
    return count ? [`${count} ${LEVELS[n - 1].name}`] : [];
  });
  return [
    `${DEMO ? 'Sample: ' : ''}${BRAND}. ${daily.country} ${flagEmoji(daily.country_iso)}`,
    `${run.points} / ${outOf(daily)} points`,
    squares(stamps),
    ...(rare.length ? [`🏅 ${rare.join(', ')}`] : []),
    `Think you know ${daily.country} better than me?`,
    link,
  ].join('\n');
}
