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

/** "Name famous places in Japan" → "Famous places"; "Name Japanese words you know" → "Words" */
export function topicLabel(prompt: string, country: string): string {
  const t = prompt
    .replace(/^name\s+/i, '')
    .replace(new RegExp(`\\s+(from|in|of)\\s+${country}$`, 'i'), '')
    .replace(/\s+you know$/i, '')
    .replace(/^[A-Z]\w+\s+(?=[a-z])/, ''); // a leading adjective such as "Japanese"
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export function todayLabel(date = new Date()): string {
  return date.toLocaleDateString('en-IN', { weekday: 'long', timeZone: 'Asia/Kolkata' });
}
