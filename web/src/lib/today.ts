export type Today = {
  country_iso: string;
  country_name: string;
  rounds: number;
  /** Total seconds across all rounds. */
  seconds: number;
  status: 'new' | 'in_progress' | 'finished';
};

/** Shown at first paint and if the server can't be reached, so the screen never waits or sits empty. */
export const FALLBACK_TODAY: Today = {
  country_iso: 'JP',
  country_name: 'Japan',
  rounds: 6,
  seconds: 90,
  status: 'new',
};

/** Loads the database client only when needed, so the first screen paints fast. */
export async function getToday(): Promise<Today> {
  const { todayJourney } = await import('./game');
  return todayJourney();
}

export function todayLabel(date = new Date()): string {
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
}
