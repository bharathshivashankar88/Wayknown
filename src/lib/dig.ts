import { supabase } from './supabase';

export type DigLayer = 1 | 2 | 3 | 4 | 5;

export type DigFind = {
  answer_id: number;
  answer: string;
  layer: DigLayer;
  layer_name: string;
  share: number;
  points: number;
};

export type DigToday = {
  country_iso: string;
  country_name: string;
  prompt: string;
  seconds: number;
  status: 'new' | 'in_progress' | 'finished';
};

export type DigStart = {
  play_id: number;
  prompt: string;
  category: string;
  country_iso: string;
  country_name: string;
  seconds: number;
  started_at: string;
  finished: boolean;
  answer_count: number;
  finds: DigFind[];
};

export type DigGuess =
  | ({ status: 'found' | 'duplicate' } & DigFind)
  | { status: 'not_found' | 'time_up' | 'finished' };

export type DigSummary = {
  finds: DigFind[];
  find_count: number;
  answer_count: number;
  points: number;
  layer_counts: number[];
  depth: number;
  depth_name: string;
  country_iso: string;
  prompt: string;
  play_date: string;
};

export const LAYERS = [
  { n: 1, name: 'Surface', bg: '#E8D2AA', fg: '#1E2B35', square: '🟨' },
  { n: 2, name: 'Familiar', bg: '#D6B485', fg: '#1E2B35', square: '🟧' },
  { n: 3, name: 'Knowledgeable', bg: '#B48A5C', fg: '#1E2B35', square: '🟫' },
  { n: 4, name: 'Insider', bg: '#7E5A3A', fg: '#FBF6EC', square: '🟪' },
  { n: 5, name: 'Bedrock', bg: '#563C2C', fg: '#FBF6EC', square: '⬛' },
] as const;

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data as T;
}

export const getTodayDig = () => rpc<DigToday>('today_dig');
export const startDig = () => rpc<DigStart>('start_dig');
export const submitGuess = (playId: number, guess: string) =>
  rpc<DigGuess>('submit_dig_guess', { p_play: playId, p_guess: guess });
export const finishDig = (playId: number) => rpc<DigSummary>('finish_dig', { p_play: playId });

/** Wordle-style share text: one row per layer that has finds, no answers revealed. */
export function shareText(s: DigSummary, countryName: string): string {
  const date = new Date(s.play_date + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  const rows = LAYERS.filter((l) => (s.layer_counts[l.n - 1] ?? 0) > 0).map(
    (l) => `${l.square.repeat(s.layer_counts[l.n - 1])} ${l.name}`,
  );
  return [
    `Wayknown Daily Dig · ${countryName} · ${date}`,
    ...rows,
    `Depth: ${s.depth_name} · ${s.find_count} finds`,
    'How well do you know the world?',
  ].join('\n');
}
