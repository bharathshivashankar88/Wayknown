import type { Board, TodayJourney } from './game';

export type Today = Pick<TodayJourney, 'country_iso' | 'country_name' | 'rounds' | 'seconds' | 'topics' | 'status'>;

/** Shown at first paint and if the server can't be reached, so the screen never waits or sits empty. */
export const FALLBACK_TODAY: Today = {
  country_iso: 'JP',
  country_name: 'Japan',
  rounds: 6,
  seconds: 90,
  topics: [
    { round: 1, category: 'food', prompt: 'Name dishes from Japan' },
    { round: 2, category: 'geography', prompt: 'Name cities in Japan' },
    { round: 3, category: 'geography', prompt: 'Name famous places in Japan' },
    { round: 4, category: 'culture', prompt: 'Name Japanese festivals and traditions' },
    { round: 5, category: 'language', prompt: 'Name Japanese words you know' },
    { round: 6, category: 'culture', prompt: 'Name Japanese arts and sports' },
  ],
  status: 'new',
};

/** Loads the database client only when needed, so the first screen paints fast. */
export async function getToday(): Promise<{ today: Today; board: Board | null }> {
  const { todayJourney, todayBoard } = await import('./game');
  const [today, board] = await Promise.all([todayJourney(), todayBoard().catch(() => null)]);
  return { today, board };
}

/** "2026-12-24" → "24 Dec", for the postmark */
export function stampDate(day: string): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}
