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
