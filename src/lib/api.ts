/** Server calls. The server owns the questions, the clock, the matching, the points and the stamps. */
export type Question = {
  round: number;
  /** Empty until the question is opened, which starts its clock. */
  question: string | null;
  tries: number;
  done: boolean;
  points: number;
  /** 1 Common to 5 Legendary; empty if missed. */
  stamp: number | null;
  seconds_left: number | null;
  answer: string | null;
};
export type Run = { id: number; practice: boolean; finished: boolean; score: number; points: number; questions: Question[] };
export type Daily = { country_iso: string; country: string; questions: number; run: Run | null };
export type Reply = {
  status: 'correct' | 'again' | 'missed' | 'empty';
  round?: number;
  answer?: string | null;
  points?: number;
  stamp?: number | null;
  /** Share of travellers who give this answer, 0 to 1. */
  share?: number | null;
  /** True until enough people have played for the share to come from real answers. */
  estimated?: boolean;
  slow?: boolean;
  second_try?: boolean;
  run: Run;
};
/** `stamps` counts how many of each level the player holds, Common first. */
export type PassportCountry = { country_iso: string; score: number; points: number; stamps: number[]; date: string };
export type RankRow = { rank: number; name: string; points: number; countries: number; visited: number; me?: boolean };
export type Rankings = { players: number; name: string; beat_pct: number | null; me: RankRow | null; top: RankRow[] };

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { ensureSession, supabase } = await import('./supabase');
  await ensureSession();
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data as T;
}

export const getDaily = () => rpc<Daily>('daily');
export const startDaily = (practice = false) => rpc<Run>('start_daily', { p_practice: practice });
export const openQuestion = (run: number) => rpc<Run>('open_question', { p_run: run });
export const answerDaily = (run: number, guess: string) => rpc<Reply>('answer_daily', { p_run: run, p_guess: guess });
export const getPassport = () => rpc<PassportCountry[]>('passport');
export const getRankings = (board: 'today' | 'world') => rpc<Rankings>('rankings', { p_board: board });
export const newName = () => rpc<string>('new_name');
export const getVisited = () => rpc<string[]>('visited');
export const setVisited = (iso: string, on: boolean) => rpc<string[]>('set_visited', { p_iso: iso, p_on: on });

/** Rounds answered correctly: these regions of the map are explored. */
export const exploredBy = (run: Run | null) => (run ? run.questions.filter((q) => q.answer).map((q) => q.round) : []);

/** How many stamps of each level a run earned, Common first. */
export const stampsOf = (run: Run | null) => [1, 2, 3, 4, 5].map((n) => run?.questions.filter((q) => q.stamp === n).length ?? 0);
