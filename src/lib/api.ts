/** Server calls. The server owns the questions, the matching, the tries and the score. */
export type Question = { round: number; question: string; tries: number; done: boolean; answer: string | null };
export type Run = { id: number; practice: boolean; finished: boolean; score: number; questions: Question[] };
export type Daily = { country_iso: string; country: string; questions: number; run: Run | null };
export type Reply = { status: 'correct' | 'again' | 'missed' | 'empty'; round?: number; answer?: string | null; run: Run };
export type PassportStamp = { country_iso: string; score: number; parts: number[]; date: string };

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { ensureSession, supabase } = await import('./supabase');
  await ensureSession();
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data as T;
}

export const getDaily = () => rpc<Daily>('daily');
export const startDaily = (practice = false) => rpc<Run>('start_daily', { p_practice: practice });
export const answerDaily = (run: number, guess: string) => rpc<Reply>('answer_daily', { p_run: run, p_guess: guess });
export const getPassport = () => rpc<PassportStamp[]>('passport');

/** Rounds answered correctly: these parts of the stamp are in colour. */
export const partsOf = (run: Run | null) => (run ? run.questions.filter((q) => q.answer).map((q) => q.round) : []);
