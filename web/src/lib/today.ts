import { ensureSession, supabase } from './supabase';

export type Today = {
  country_iso: string;
  country_name: string;
  prompt: string;
  seconds: number;
  status: 'new' | 'in_progress' | 'finished';
};

/** Shown while loading or if the server can't be reached, so the screen never sits empty. */
export const FALLBACK_TODAY: Today = {
  country_iso: 'JP',
  country_name: 'Japan',
  prompt: 'Name dishes from Japan',
  seconds: 60,
  status: 'new',
};

export async function getToday(): Promise<Today> {
  await ensureSession();
  const { data, error } = await supabase.rpc('today_dig');
  if (error) throw error;
  return data as Today;
}

/** The unlit line-art scene for a country, if we have its art yet. */
export function unlitScene(iso: string): string | null {
  const withArt = ['JP'];
  return withArt.includes(iso) ? `${import.meta.env.BASE_URL}scenes/${iso.toLowerCase()}/0.jpg` : null;
}

export function todayLabel(date = new Date()): string {
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
}
