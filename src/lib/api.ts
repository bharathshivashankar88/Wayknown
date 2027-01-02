import { DEMO } from './brand';
import { rememberCrest } from './identity';
import { count, type Step } from './steps';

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
  /** The very first question a traveller gets: no clock runs. */
  untimed?: boolean;
};
export type Run = { id: number; practice: boolean; finished: boolean; score: number; points: number; questions: Question[] };
/** `pack`: an open country beside today's, with a new set of questions each day. `left`: its sets still to come. `dare`: the friend's dare whose questions these are. */
export type Daily = { country_iso: string; country: string; theme?: string | null; questions: number; run: Run | null; pack?: boolean; left?: number; dare?: string };
export type Pack = { country_iso: string; country: string; started: boolean; finished: boolean; score: number | null; points: number | null; /** sets still to come after this one */ left?: number };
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
export type PassportCountry = { country_iso: string; score: number; points: number; stamps: number[]; date: string; /** the day each level was first earned */ dates?: (string | null)[] };
export type RankBoard = 'today' | 'week' | 'world' | 'friends';
/** What players see of each other. `crest` is their animal, `google` whether they signed in with it. */
export type Person = {
  name: string;
  crest: string;
  home: string | null;
  google: boolean;
  /** only if they chose to show it */
  photo: string | null;
  days: number;
  /** countries really visited; empty unless they chose to show it */
  visited: number | null;
  /** leads to their page, #/t/code */
  code: string;
  /** only friends get this */
  instagram?: string | null;
};
/** What someone has done in the game. `stamps` counts each stamp once, `sets` the countries with all five. */
export type Stats = { points: number; explored: number; stamps: number; legendary: number; sets: number; collection: { country_iso: string; levels: number[] }[] };
/** asked: I asked them. asks: they asked me. */
export type Bond = 'me' | 'friend' | 'asked' | 'asks' | 'none';
export type Traveller = Person & { bond: Bond; stats: Stats; mine: Stats; my_crest: string };
export type Circle = { friends: Person[]; asks: Person[]; challenges: Dare[] };
export type RankRow = Person & { rank: number; points: number; /** finished */ games: number; countries: number; /** how many of each level, Common first */ stamps: number[]; me?: boolean };
export type Rankings = { players: number; name: string; crest: string; /** the player's own name, not an animal's */ chosen: boolean; beat_pct: number | null; me: RankRow | null; top: RankRow[] };

/** One day's outcome. Not final until the day is over. */
export type DayResult = {
  date: string;
  final: boolean;
  country_iso: string;
  name: string;
  crest: string;
  chosen: boolean;
  points: number;
  score: number;
  players: number;
  rank: number;
  beat_pct: number | null;
  /** The rarest stamp earned that day, 1 to 5; empty if none. */
  stamp: number | null;
  pack?: boolean;
  mark: 'winner' | 'gold' | 'silver' | 'bronze' | 'explorer' | 'place';
};

/** A friend's finished game, seen through their link. `open`: the same questions can still be played. */
export type Dare = Omit<Person, 'code'> & { /** of the dare, not the traveller */ code: string; country_iso: string; country: string; pack: boolean; points: number; score: number; mine: boolean; open: boolean; /** by this player */ played?: boolean; stamps: number[] };
/** Days played in a row, where a single missed day doesn't count against the player. `week` ends with today. */
export type Trail = { days: number; best: number; week: boolean[]; saved: boolean; companions: number; tomorrow: { country_iso: string; country: string; theme: string | null } | null };

/** The player's own profile. `shared`: the preview player everyone uses until real accounts are on. */
export type Account = {
  code: string;
  stats: Stats;
  show_travels: boolean;
  name: string;
  crest: string;
  chosen: boolean;
  /** from Google, offered as a name */
  first_name: string | null;
  google: boolean;
  /** their Google photo, shown to others only with `show_photo` */
  photo: string | null;
  show_photo: boolean;
  home: string | null;
  instagram: string | null;
  since: string;
  saved: boolean;
  shared: boolean;
  email: string | null;
  days: number;
  stamps: number;
  visited: number;
};

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  if (DEMO) return (await import('./demo')).answer(fn, args) as T;
  const { ensureSession, known, supabase } = await import('./supabase');
  if (!(await known())) {
    if (fn in VISITOR) return (await VISITOR[fn]()) as T;
    await ensureSession();
    void getAccount().catch(() => {}); // the animal in the corner, now that there is one
  }
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  if (STEPS[fn]) count(STEPS[fn]);
  if ((data as Reply)?.run?.finished || (data as GameReply)?.game?.finished) count('finish');
  return data as T;
}
const STEPS: Record<string, Step> = { start_daily: 'start', start_pack: 'start', open_game: 'start', answer_daily: 'answer', answer_game: 'answer' };

/** Someone who only looks around is nobody yet. Their player is made when they first play, or open a page about themself. */
let welcome: Promise<{ daily: Daily; all: Explore }> | null = null;
const greet = () =>
  (welcome ??= import('./supabase')
    .then(({ supabase }) => supabase.rpc('welcome'))
    .then(({ data, error }) => {
      if (error) throw error;
      return data as { daily: Daily; all: Explore };
    })
    .catch((e) => {
      welcome = null; // so "Try again" can
      throw e;
    }));
const VISITOR: Record<string, () => unknown> = {
  daily: () => greet().then((w) => w.daily),
  explore: () => greet().then((w) => w.all),
  passport: () => [],
  circle: () => ({ friends: [], asks: [], challenges: [] }) satisfies Circle,
  day_result: () => null,
  to_beat: () => Promise.reject(new Error('visitor')),
};
/** The player's animal, if this device has a player */
export const getCorner = async () => {
  if (!DEMO && !(await (await import('./supabase')).known())) return;
  await getAccount();
};

export const getDaily = () => rpc<Daily>('daily');
export const startDaily = (practice = false) => rpc<Run>('start_daily', { p_practice: practice });
/** The order they are offered in; any other comes after. */
const ROUTE = ['IN', 'IT', 'EG', 'BR', 'MX'];
const stop = (p: Pack) => (ROUTE.includes(p.country_iso) ? ROUTE.indexOf(p.country_iso) : ROUTE.length);
export const getPacks = async () => (await rpc<Pack[]>('packs')).sort((a, b) => stop(a) - stop(b));
export const getPack = async (iso: string, dare?: string): Promise<Daily> => {
  const p = await rpc<Daily | null>('pack', { p_iso: iso, ...(dare && { p_dare: dare }) });
  if (!p) throw new Error('country not open');
  return { ...p, pack: true, dare };
};
export const startPack = (iso: string, dare?: string) => rpc<Run>('start_pack', { p_iso: iso, ...(dare && { p_dare: dare }) });
export const getPackResult = async (iso: string, run: number) => {
  const r = await rpc<DayResult | null>('pack_result', { p_iso: iso, p_run: run });
  return r && { ...r, pack: true };
};
/** Pages of today's game, or of an open country's. */
export const at = (d: Daily, page: 'intro' | 'play' | 'share') => (d.pack ? `#/c/${d.country_iso}${page === 'intro' ? '' : `/${page}`}` : page === 'intro' ? '#/today' : `#/${page}`);
export const openQuestion = (run: number) => rpc<Run>('open_question', { p_run: run });
export const answerDaily = (run: number, guess: string) => rpc<Reply>('answer_daily', { p_run: run, p_guess: guess });
export const getPassport = () => rpc<PassportCountry[]>('passport');
/** One game, or all five together. Everywhere, points add up; in one country they are out of 100: the best go at a game, or the Way Score for all of them. */
export const getRankings = (board: RankBoard, game: GameId | 'all' = 'all', iso: string | null = null) => rpc<Rankings>('ranking_in', { p_board: board, p_game: game, p_iso: iso });
/** Today so far, or the last day finished before today. */
export const getDayResult = (today: boolean) => rpc<DayResult | null>('day_result', { p_today: today });
export const getTrail = () => rpc<Trail>('trail');
export const makeDare = (run: number) => rpc<string>('dare', { p_run: run });
export const getDare = (code: string) => rpc<Dare | null>('dare_view', { p_code: code });
export const acceptDare = (code: string) => rpc<boolean>('accept_dare', { p_code: code });
export const setPhoto = (on: boolean) => rpc<boolean>('set_photo', { p_on: on });
/** The server won't keep that name or username */
export const refused = (e: unknown) => (e as { code?: string })?.code === '22023';
/** A name still on its way to the server, so that the next page shows the new one and not the old. */
let saving: Promise<unknown> = Promise.resolve();
export const getAccount = () =>
  saving.catch(() => {}).then(() => rpc<Account>('account')).then((a) => {
    rememberCrest(a.crest);
    return a;
  });
export const getTraveller = (code: string) => rpc<Traveller | null>('traveller', { p_code: code });
export const getCircle = () => rpc<Circle>('circle');
/** Asks, or says yes to someone who asked. Returns how things stand now. */
export const askFriend = (code: string) => rpc<Bond>('ask_friend', { p_code: code });
/** Says no, takes back a request, or ends a friendship. */
export const leaveFriend = (code: string) => rpc<Bond>('leave_friend', { p_code: code });
export const challengeFriend = (run: number, code: string) => rpc<boolean>('challenge', { p_run: run, p_code: code });
/** An animal with a word before it, or with a name of one's own. */
export const setIdentity = (crest: string, word: string | null, own: string | null) => {
  const sent = saving
    .catch(() => {})
    .then(() => rpc<string>('set_identity', { p_crest: crest, p_word: word, p_own: own }))
    .then((name) => {
      rememberCrest(crest);
      return name;
    });
  saving = sent;
  return sent;
};
export const setTravels = (on: boolean) => rpc<boolean>('set_travels', { p_on: on });
export const setHome = (iso: string | null) => rpc<null>('set_home', { p_iso: iso });
/** An empty name removes it. Returns what was kept. */
export const setInstagram = (name: string) => rpc<string | null>('set_instagram', { p_name: name });
export const deleteAccount = () => rpc<null>('delete_account');
/** The server's daily limit on games for fun and new names */
export const overLimit = (e: unknown) => (e as { code?: string })?.code === 'P0429';
export const getVisited = () => rpc<string[]>('visited');
export const setVisited = (iso: string, on: boolean) => rpc<string[]>('set_visited', { p_iso: iso, p_on: on });

/** Rounds answered correctly: these regions of the map are explored. */
export const exploredBy = (run: Run | null) => (run ? run.questions.filter((q) => q.answer).map((q) => q.round) : []);

/** The stamp of each question in turn, empty where it was missed. */
export const stampsInOrder = (run: Run) => run.questions.map((q) => q.stamp);

/** How many stamps of each level a run earned, Common first. */
export const stampsOf = (run: Run | null) => [1, 2, 3, 4, 5].map((n) => run?.questions.filter((q) => q.stamp === n).length ?? 0);

/* The five games of every country, and the points saved */

export type GameId = 'rare' | 'pinpoint' | 'where' | 'table' | 'time';
/** `ever`: finished at least once. `left`: sets this player has not had. `state` done is for today; waits: Rare Finds, until its country is the country of the day; soon: no questions yet. */
export type GameState = { game: GameId; state: 'new' | 'going' | 'done' | 'waits' | 'soon'; ever: boolean; best: number | null; points: number | null; left: number };
/** `points`: everything ever earned, never taken away by a bad day. */
export type Explore = { points: number; today: string; saved: boolean; countries: { country_iso: string; country: string; games: GameState[] }[] };
export type Show = { ask?: string; src?: string; name?: string; about?: string; options?: string[]; moments?: string[] };
export type GameView = {
  play: number;
  game: Exclude<GameId, 'rare'>;
  country_iso: string;
  country: string;
  parts: number;
  part: number;
  marks: number[];
  /** This part, once its clock runs; empty between two parts. */
  show: Show | null;
  /** Seconds since it was first shown */
  waited: number | null;
  tries: number;
  /** Where: options ruled out. Time Traveller: moments in their place. */
  held: number[];
  points: number | null;
  finished: boolean;
  left: number;
};
/** What the server says about an answer. Never what was missed. */
export type GameReply = { game: GameView; points?: number; again?: boolean; stale?: boolean; km?: number; spot?: boolean; right?: number[] };
/** Today's best Way Score in a country, and the best single go at each of its games */
export type ToBeat = { top: { name: string; points: number; me: boolean } | null; games: Partial<Record<GameId, { points: number; me: boolean }>> };
export const getToBeat = (iso: string) => rpc<ToBeat>('to_beat', { p_iso: iso });
export const getExplore = () => rpc<Explore>('explore');
export const openGame = (iso: string, game: GameId) => rpc<GameView>('open_game', { p_iso: iso, p_game: game });
export const answerGame = (v: GameView, answer: number | number[]) => rpc<GameReply>('answer_game', { p_play: v.play, p_part: v.part, p_answer: answer });
