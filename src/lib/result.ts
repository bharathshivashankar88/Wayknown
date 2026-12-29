import type { DayResult } from './api';
import { DEMO } from './brand';

const ordinal = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;

const INK = { winner: '#c4200c', gold: '#9a6a08', silver: '#5d6973', bronze: '#96501f', explorer: '#102b40', place: '#102b40' };
const TOP = { gold: 'Top 10%', silver: 'Top 25%', bronze: 'Top 50%' };

/** What a result says, in the same words everywhere: big line, small line, ink. */
export function describe(r: DayResult): { big: string; small: string; ink: string } {
  if (r.pack) {
    if (r.players < 2) return { big: 'First in', small: 'to finish it', ink: INK.winner };
    return r.players < 20 ? { big: ordinal(r.rank), small: `of ${r.players} so far`, ink: INK.place } : { big: `Beat ${r.beat_pct}%`, small: 'of travellers', ink: INK.place };
  }
  if (r.players < 2) return { big: 'First in', small: r.final ? 'on the day' : 'so far today', ink: INK.winner };
  if (!r.final) {
    // early on, and in small groups, a place says more than a percentage
    return r.players < 20 ? { big: ordinal(r.rank), small: `of ${r.players} so far`, ink: INK.place } : { big: `Beat ${r.beat_pct}%`, small: 'so far today', ink: INK.place };
  }
  const ink = INK[r.mark];
  if (r.mark === 'winner') return { big: 'Winner', small: `of ${r.players} players`, ink };
  if (r.mark === 'place') return { big: ordinal(r.rank), small: `of ${r.players} players`, ink };
  if (r.mark === 'explorer') return { big: 'Explorer', small: `${r.points} points`, ink };
  return { big: TOP[r.mark], small: `of ${r.players} players`, ink };
}

const KEY = DEMO ? 'wayknown-demo-seen' : 'wayknown-result-seen';
export const isNew = (r: DayResult) => {
  try {
    return localStorage.getItem(KEY) !== r.date;
  } catch {
    return false;
  }
};
export const markSeen = (r: DayResult) => {
  try {
    localStorage.setItem(KEY, r.date);
  } catch {
    /* private browsing: it may be shown again */
  }
};
