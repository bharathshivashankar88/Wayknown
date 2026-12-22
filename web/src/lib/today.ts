export type Today = {
  country_iso: string;
  country_name: string;
  prompt: string;
  seconds: number;
  status: 'new' | 'in_progress' | 'finished';
};

/** Shown at first paint and if the server can't be reached, so the screen never waits or sits empty. */
export const FALLBACK_TODAY: Today = {
  country_iso: 'JP',
  country_name: 'Japan',
  prompt: 'Name dishes from Japan',
  seconds: 60,
  status: 'new',
};

/** Loads the database client only when needed, so the first screen paints fast. */
export async function getToday(): Promise<Today> {
  const { ensureSession, supabase } = await import('./supabase');
  await ensureSession();
  const { data, error } = await supabase.rpc('today_dig');
  if (error) throw error;
  return data as Today;
}

export function todayLabel(date = new Date()): string {
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
}
