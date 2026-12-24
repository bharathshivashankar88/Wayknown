/** Server calls for the daily game. The server owns timing, matching and scoring. */
export type Find = {
  answer_id: number;
  answer: string;
  layer: number;
  layer_name: string;
  share: number;
  points: number;
};

export type Play = {
  play_id: number;
  prompt: string;
  category: string;
  country_iso: string;
  country_name: string;
  seconds: number;
  started_at: string;
  finished: boolean;
  answer_count: number;
  finds: Find[];
};

export type Guess = ({ status: 'found' | 'duplicate' } & Find) | { status: 'not_found' | 'time_up' | 'finished' };

export type Summary = {
  finds: Find[];
  find_count: number;
  answer_count: number;
  points: number;
  country_iso: string;
  prompt: string;
  play_date: string;
};

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { ensureSession, supabase } = await import('./supabase');
  await ensureSession();
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data as T;
}

export const startPlay = () => rpc<Play>('start_dig');
export const submitGuess = (playId: number, guess: string) => rpc<Guess>('submit_dig_guess', { p_play: playId, p_guess: guess });
export const finishPlay = (playId: number) => rpc<Summary>('finish_dig', { p_play: playId });

/* ---------- Journeys: a day's game is 6 short rounds through one country ---------- */

export type Round = {
  round: number;
  prompt: string;
  category: string;
  seconds: number;
  answer_count: number;
  play_id: number | null;
  started_at: string | null;
  finished: boolean;
};

export type Journey = {
  journey_play_id: number;
  title: string;
  country_iso: string;
  country_name: string;
  play_date: string;
  /** A practice run: never counts on today's board. */
  practice?: boolean;
  finished: boolean;
  rounds: Round[];
  finds: (Find & { round: number })[];
};

export type RoundStart = { play_id: number; round: number; started_at: string; seconds: number; finished: boolean };

export type JourneySummary = Journey & {
  find_count: number;
  answer_count: number;
  points: number;
  /** Pieces of the map opened, 0 to 24. */
  pieces: number;
  /** Level the server awarded, 0 (Newcomer) to 5 (Wayfinder). */
  stage: number;
};

export type TodayJourney = {
  journey_id: number;
  title: string;
  country_iso: string;
  country_name: string;
  rounds: number;
  seconds: number;
  first_prompt: string;
  topics: { round: number; category: string; prompt: string }[];
  status: 'new' | 'in_progress' | 'finished';
};

/** How today's travellers did. `me` and `rarest` appear only once this player has finished. */
export type Board = {
  play_date: string;
  players: number;
  /** Players who reached each level or higher, Newcomer to Wayfinder. */
  reached: number[];
  me: { points: number; pieces: number; stage: number; find_count: number; rank: number; beat_pct: number | null } | null;
  rarest: { answer: string; prompt: string; players: number } | null;
};

export const todayJourney = () => rpc<TodayJourney>('today_journey');
/** Today's ranked journey, or with practice a fresh practice run (only after the ranked one is finished). */
export const startJourney = (practice = false) =>
  rpc<Journey>('start_journey', practice ? { p_practice: true } : undefined);
export const startRound = (journeyPlayId: number, round: number) =>
  rpc<RoundStart>('start_round', { p_journey_play: journeyPlayId, p_round: round });
export const todayBoard = () => rpc<Board>('today_board');
export const finishJourney = (journeyPlayId: number) => rpc<JourneySummary>('finish_journey', { p_journey_play: journeyPlayId });
