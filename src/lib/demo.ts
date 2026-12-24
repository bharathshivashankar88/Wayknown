/**
 * The demo, at ?demo: the whole app filled with made-up players, for showing roamly to people.
 * It never talks to the server, nothing here reaches the real ranking, and every page says "Sample data".
 */
import type { Account, Daily, DayResult, PassportCountry, Question, RankBoard, RankRow, Rankings, Reply, Run } from './api';

const NAME = 'Amber Kestrel 27';
const PLAYERS = 1248;
const QUESTIONS = ['Name something you would pack for Japan.', 'Name a sound you might hear in Tokyo.', 'Name something worth waking up early for in Japan.', 'Name a gift you would take to a friend in Japan.', 'Name something you would photograph in Japan.'];
const LEVELS = [2, 1, 4, 3, 5];
const SHARES = [0.21, 0.07, 0.024, 0.009, 0.003];

const day = (back: number) => new Date(Date.now() + 5.5 * 3_600_000 - back * 86_400_000).toISOString().slice(0, 10);

type Row = [name: string, points: number, countries: number, visited: number];
const BOARDS: Record<RankBoard, Row[]> = {
  today: [['Golden Kingfisher 89', 210, 1, 41], ['Quiet Heron 57', 200, 1, 18], ['Lucky Camel 73', 190, 1, 27], ['Windy Puffin 18', 180, 1, 9], ['Roaming Otter 62', 180, 1, 33], ['Silver Lynx 04', 170, 1, 12], ['Sunny Ibex 31', 170, 1, 22], ['Coral Turtle 95', 160, 1, 7], ['Brave Yak 40', 160, 1, 15], ['Midnight Crane 12', 150, 1, 52]],
  week: [['Quiet Heron 57', 420, 1, 18], ['Midnight Crane 12', 410, 1, 52], ['Golden Kingfisher 89', 400, 1, 41], ['Coral Turtle 95', 380, 1, 7], ['Lucky Camel 73', 370, 1, 27], ['Misty Fox 66', 360, 1, 30], ['Roaming Otter 62', 350, 1, 33], ['Brave Yak 40', 330, 1, 15], ['Velvet Gecko 21', 320, 1, 11], ['Windy Puffin 18', 310, 1, 9]],
  world: [['Midnight Crane 12', 250, 1, 52], ['Golden Kingfisher 89', 240, 1, 41], ['Quiet Heron 57', 230, 1, 18], ['Misty Fox 66', 230, 1, 30], ['Lucky Camel 73', 220, 1, 27], ['Coral Turtle 95', 210, 1, 7], ['Roaming Otter 62', 210, 1, 33], ['Velvet Gecko 21', 200, 1, 11], ['Brave Yak 40', 200, 1, 15], ['Silver Lynx 04', 190, 1, 12]],
};

let name = NAME;
let home: string | null = 'IN';
let run: Run | null = null;
let games = 0;
let opened = 0;
let visited = ['IN', 'JP', 'LK', 'NP', 'TH', 'VN', 'SG', 'ID', 'AE', 'TR', 'EG', 'KE', 'IT', 'FR', 'ES', 'PT', 'GB', 'IS', 'US', 'MX', 'PE', 'BR', 'AU', 'NZ'];

const fresh = (practice: boolean): Run => ({
  id: ++games,
  practice,
  finished: false,
  score: 0,
  points: 0,
  questions: QUESTIONS.map((_, i): Question => ({ round: i + 1, question: null, tries: 0, done: false, points: 0, stamp: null, seconds_left: null, answer: null })),
});
const copy = <T,>(x: T): T => structuredClone(x);
const mine = () => (run?.finished && !run.practice ? run : null);

function board(which: RankBoard): Rankings {
  const points = which === 'week' ? 340 + (mine()?.points ?? 0) / 10 : which === 'world' ? 210 : mine()?.points;
  const rows: RankRow[] = BOARDS[which].map(([n, p, c, v]) => ({ rank: 0, name: n, points: p, countries: c, visited: v }));
  let me: RankRow | null = null;
  if (points !== undefined) {
    me = { rank: 0, name, points, countries: 1, visited: visited.length, me: true };
    rows.push(me);
  }
  rows.sort((a, b) => b.points - a.points || Number(!!b.me) - Number(!!a.me));
  for (const r of rows) r.rank = rows.findIndex((x) => x.points === r.points) + 1;
  return { players: PLAYERS, name, beat_pct: me ? 99 : null, me, top: rows };
}

function result(today: boolean): DayResult | null {
  const r = mine();
  if (today && !r) return null;
  const base = { country_iso: 'JP', name, players: PLAYERS };
  if (!today) return { ...base, date: day(1), final: true, points: 180, score: 5, rank: 31, beat_pct: 97, stamp: 5, mark: 'gold' };
  const place = board('today').me!.rank;
  return { ...base, date: day(0), final: false, points: r!.points, score: r!.score, rank: place, beat_pct: 99, stamp: Math.max(0, ...r!.questions.map((q) => q.stamp ?? 0)) || null, mark: 'place' };
}

function reply(guess: string): Reply {
  const q = run!.questions.find((x) => !x.done)!;
  if (!guess.trim()) return { status: 'empty', run: copy(run!) };
  const slow = Date.now() - opened > 22_000;
  const stamp = slow ? 1 : LEVELS[q.round - 1];
  Object.assign(q, { done: true, tries: 1, answer: guess.trim().replace(/^./, (c) => c.toUpperCase()), stamp, points: stamp * 10, seconds_left: null });
  run!.score += 1;
  run!.points += q.points;
  run!.finished = run!.questions.every((x) => x.done);
  return { status: 'correct', round: q.round, answer: q.answer, points: q.points, stamp, share: SHARES[stamp - 1], estimated: false, slow, second_try: false, run: copy(run!) };
}

export function answer(fn: string, args: Record<string, unknown> = {}): unknown {
  switch (fn) {
    case 'daily':
      return { country_iso: 'JP', country: 'Japan', questions: 5, run: mine() && copy(mine()) } satisfies Daily;
    case 'start_daily':
      run = fresh(!!args.p_practice);
      return copy(run);
    case 'open_question': {
      const q = run!.questions.find((x) => !x.done);
      if (q && !q.question) {
        q.question = QUESTIONS[q.round - 1];
        opened = Date.now();
      }
      const out = copy(run!);
      for (const x of out.questions) if (x.question && !x.done) x.seconds_left = Math.max(0, 20 - (Date.now() - opened) / 1000);
      return out;
    }
    case 'answer_daily':
      return reply(String(args.p_guess ?? ''));
    case 'passport':
      return [{ country_iso: 'JP', score: 5, points: 210, stamps: [48, 37, 21, 9, 4], date: day(mine() ? 0 : 1) }] satisfies PassportCountry[];
    case 'rankings':
      return board(args.p_board as RankBoard);
    case 'day_result':
      return result(!!args.p_today);
    case 'new_name':
      return (name = `${['Amber', 'Indigo', 'Rusty', 'Cloudy', 'Mellow'][games++ % 5]} ${['Kestrel', 'Tapir', 'Heron', 'Lemur', 'Finch'][games % 5]} ${10 + ((games * 37) % 90)}`);
    case 'account':
      return { name, home, since: day(143), saved: true, shared: false, email: 'traveller@example.com', days: 34, stamps: 119, visited: visited.length } satisfies Account;
    case 'set_home':
      home = (args.p_iso as string | null) ?? null;
      return null;
    case 'visited':
      return [...visited];
    case 'set_visited':
      visited = args.p_on ? [...new Set([...visited, args.p_iso as string])] : visited.filter((v) => v !== args.p_iso);
      return [...visited];
    default:
      return null;
  }
}
