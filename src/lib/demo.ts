/**
 * The demo, at ?demo: the whole app filled with made-up players, for showing Wayknown to people.
 * It never talks to the server, nothing here reaches the real ranking, and every page says "Sample data".
 */
import type { Account, Daily, Dare, Pack, DayResult, Person, PassportCountry, Question, Bond, Circle, RankBoard, RankRow, Rankings, Reply, Run, Stats, Trail, Traveller, GameId, ToBeat } from './api';
import { answerSample, openSample, sampleWorld } from './demo-games';

/** Made-up people. The others still travel under their animal's name. */
const PEOPLE: Record<string, [name: string, home: string]> = { Kingfisher: ['Ananya', 'IN'], Heron: ['Mateo', 'BR'], Camel: ['Layla', 'EG'], Otter: ['Freya', 'NO'], Turtle: ['Kenji', 'JP'], Crane: ['Chloé', 'FR'], Fox: ['Tomás', 'MX'] };
const person = (called: string, days: number, visited: number): Person => {
  const crest = called.split(' ')[1];
  const real = PEOPLE[crest];
  return { name: real?.[0] ?? called.replace(/ \d+$/, ''), crest, home: real?.[1] ?? null, google: !!real, photo: null, days, visited: visited % 2 ? visited : null, code: crest.toLowerCase() };
};
const PLAYERS = 1248;
const QUESTIONS = ['Name something you would pack for Japan.', 'Name a sound you might hear in Tokyo.', 'Name something worth waking up early for in Japan.', 'Name a gift you would take to a friend in Japan.', 'Name something you would photograph in Japan.'];
const LEVELS = [2, 1, 4, 3, 5];
const SHARES = [0.21, 0.07, 0.024, 0.009, 0.003];

const day = (back: number) => new Date(Date.now() + 5.5 * 3_600_000 - back * 86_400_000).toISOString().slice(0, 10);

type Row = [name: string, points: number, countries: number, visited: number];
const BOARDS: Record<RankBoard, Row[]> = {
  today: [['Golden Kingfisher 89', 84, 1, 41], ['Quiet Heron 57', 80, 1, 18], ['Lucky Camel 73', 76, 1, 27], ['Windy Puffin 18', 72, 1, 9], ['Roaming Otter 62', 72, 1, 33], ['Silver Lynx 04', 68, 1, 12], ['Sunny Ibex 31', 68, 1, 22], ['Coral Turtle 95', 64, 1, 7], ['Brave Yak 40', 64, 1, 15], ['Midnight Crane 12', 60, 1, 52]],
  week: [['Quiet Heron 57', 168, 1, 18], ['Midnight Crane 12', 164, 1, 52], ['Golden Kingfisher 89', 160, 1, 41], ['Coral Turtle 95', 152, 1, 7], ['Lucky Camel 73', 148, 1, 27], ['Misty Fox 66', 144, 1, 30], ['Roaming Otter 62', 140, 1, 33], ['Brave Yak 40', 132, 1, 15], ['Velvet Gecko 21', 128, 1, 11], ['Windy Puffin 18', 124, 1, 9]],
  friends: [['Quiet Heron 57', 244, 4, 18], ['Lucky Camel 73', 216, 3, 27], ['Coral Turtle 95', 156, 3, 7], ['Sunny Ibex 31', 112, 2, 22], ['Velvet Gecko 21', 0, 1, 11]],
  world: [['Midnight Crane 12', 372, 6, 52], ['Golden Kingfisher 89', 356, 6, 41], ['Quiet Heron 57', 324, 6, 18], ['Misty Fox 66', 296, 5, 30], ['Lucky Camel 73', 248, 4, 27], ['Coral Turtle 95', 216, 4, 7], ['Roaming Otter 62', 204, 3, 33], ['Velvet Gecko 21', 172, 3, 11], ['Brave Yak 40', 152, 2, 15], ['Silver Lynx 04', 76, 1, 12]],
};

let name = 'Maya';
let crest = 'Falcon';
let chosen = true;
let home: string | null = 'IN';
let instagram: string | null = null;
let run: Run | null = null;
let live: Run | null = null; // the game being played, today's or an open country's
let asked = 'Japan';
let games = 0;
let opened = 0;
let visited = ['IN', 'JP', 'LK', 'NP', 'TH', 'VN', 'SG', 'ID', 'AE', 'TR', 'EG', 'KE', 'IT', 'FR', 'ES', 'PT', 'GB', 'IS', 'US', 'MX', 'PE', 'BR', 'AU', 'NZ'];

let showTravels = false;
const bonds: Record<string, Bond> = { heron: 'friend', camel: 'friend', turtle: 'friend', ibex: 'friend', gecko: 'friend', otter: 'asks' };
const myStats = (): Stats => {
  const won = Object.entries(trips).filter(([, t]) => t.finished).map(([iso, t]) => ({ country_iso: iso, levels: [1, 2, 3, 4, 5].filter((l) => t.questions.some((q) => q.stamp === l)) }));
  const collection = [{ country_iso: 'JP', levels: [1, 2, 3, 4, 5] }, ...won];
  return { points: 84 + Object.values(trips).reduce((a, t) => a + (t.finished ? t.points : 0), 0), explored: collection.length, stamps: collection.reduce((a, c) => a + c.levels.length, 0), legendary: 5, sets: collection.filter((c) => c.levels.length === 5).length, collection };
};

const fresh = (practice: boolean): Run => ({
  id: ++games,
  practice,
  finished: false,
  score: 0,
  points: 0,
  questions: QUESTIONS.map((_, i): Question => ({ round: i + 1, question: null, tries: 0, done: false, points: 0, stamp: null, seconds_left: null, answer: null })),
});
const PACKS = { IN: 'India', IT: 'Italy', EG: 'Egypt', BR: 'Brazil', MX: 'Mexico' } as Record<string, string>;
const done = (points: number[]): Run => ({ ...fresh(false), finished: true, score: 5, points: points.reduce((a, b) => a + b), questions: points.map((p, i): Question => ({ round: i + 1, question: 'Sample question', tries: 1, done: true, points: p, stamp: p / 4, seconds_left: null, answer: 'Sample answer' })) });
const trips: Record<string, Run> = { IN: done([8, 12, 20, 4, 16]), EG: done([4, 8, 12, 16, 8]) };
const copy = <T,>(x: T): T => structuredClone(x);
const mine = () => (run?.finished && !run.practice ? run : null);

/** Made-up stamps that could add up to these points: five a game, four points a level */
function spread(points: number, games: number) {
  const five = Math.max(1, Math.round(points / 68), games) * 5;
  const out = [0, 0, 0, 0, 0];
  let left = Math.round(points / 4);
  for (let i = 0; i < five && left > 0; i++) {
    const fair = left / (five - i);
    const level = Math.max(1, Math.min(5, left, Math.round(fair + (i % 3) - 1)));
    out[level - 1]++;
    left -= level;
  }
  return out;
}

/** How the made-up points are spread over the games */
const PART: Record<string, number> = { all: 3.6, rare: 1, pinpoint: 0.8, where: 0.7, table: 0.6, time: 0.5 };
function board(which: RankBoard, game = 'rare', iso = ''): Rankings {
  const by = (iso && which !== 'today' ? 0.4 : 1) * (which === 'world' && game === 'all' ? 2 : 1) * PART[game];
  const share = (n: string, p: number) => Math.round((p * by * (0.8 + ((n.length * 7 + game.length * 5 + (iso ? iso.charCodeAt(0) * n.charCodeAt(0) : 0)) % 9) / 20)) / 10) * 10;
  const base = which === 'friends' ? 124 + (mine()?.points ?? 0) : which === 'week' ? 136 + (mine()?.points ?? 0) / 10 : which === 'world' ? 84 + Object.values(trips).reduce((a, r) => a + (r.finished ? r.points : 0), 0) : mine()?.points;
  const all = sampleWorld(PACKS, trips, mine() ?? (run?.practice ? null : run)).points;
  const points = game === 'all' ? (which === 'world' ? Math.round((all * (iso ? 0.3 : 1)) / 10) * 10 : base === undefined ? undefined : base * 3) : base === undefined ? undefined : Math.round((base * by) / 10) * 10;
  const plays = (p: number) => Math.max(1, Math.round(p / (game === 'rare' ? 66 : 66)));
  const rows: RankRow[] = BOARDS[which].map(([n, p, c, v]) => ({ ...person(n, 3 + (p % 41), v), rank: 0, points: share(n, p), games: p ? plays(share(n, p)) : 0, countries: c, stamps: spread(p, c) }));
  let me: RankRow | null = null;
  if (points !== undefined) {
    me = { code: 'me', rank: 0, name, crest, home, google: true, photo: null, days: 34, instagram, points, games: plays(points), countries: which === 'world' ? 1 + Object.values(trips).filter((r) => r.finished).length : 1, visited: visited.length, stamps: which === 'today' ? [1, 2, 3, 4, 5].map((l) => mine()!.questions.filter((q) => q.stamp === l).length) : spread(base!, which === 'world' ? 3 : 2), me: true };
    rows.push(me);
  }
  if (iso) {
    const most = Math.max(...rows.map((r) => r.points), 1);
    for (const r of rows) r.points = Math.round((r.points / most) * 885) / 10;
  }
  rows.sort((a, b) => b.points - a.points || Number(!!b.me) - Number(!!a.me));
  for (const r of rows) r.rank = rows.findIndex((x) => x.points === r.points) + 1;
  return { players: which === 'friends' ? rows.length : PLAYERS, name, crest, chosen, beat_pct: me ? 99 : null, me, top: rows };
}

function result(today: boolean): DayResult | null {
  const r = mine();
  if (today && !r) return null;
  const base = { country_iso: 'JP', name, crest, chosen, players: PLAYERS };
  if (!today) return { ...base, date: day(1), final: true, points: 72, score: 5, rank: 31, beat_pct: 97, stamp: 5, mark: 'gold' };
  const place = board('today').me!.rank;
  return { ...base, date: day(0), final: false, points: r!.points, score: r!.score, rank: place, beat_pct: 99, stamp: Math.max(0, ...r!.questions.map((q) => q.stamp ?? 0)) || null, mark: 'place' };
}

function reply(guess: string): Reply {
  const run = live!;
  const q = run.questions.find((x) => !x.done)!;
  if (!guess.trim()) return { status: 'empty', run: copy(run) };
  const slow = Date.now() - opened > 22_000;
  const stamp = slow ? 1 : LEVELS[q.round - 1];
  Object.assign(q, { done: true, tries: 1, answer: guess.trim().replace(/^./, (c) => c.toUpperCase()), stamp, points: stamp * 4, seconds_left: null });
  run.score += 1;
  run.points += q.points;
  run.finished = run.questions.every((x) => x.done);
  return { status: 'correct', round: q.round, answer: q.answer, points: q.points, stamp, share: SHARES[stamp - 1], estimated: false, slow, second_try: false, run: copy(run) };
}

export function answer(fn: string, args: Record<string, unknown> = {}): unknown {
  switch (fn) {
    case 'daily':
      return { country_iso: 'JP', country: 'Japan', theme: 'Snow country', questions: 5, run: mine() && copy(mine()) } satisfies Daily;
    case 'start_daily':
      run = fresh(!!args.p_practice);
      live = run;
      asked = 'Japan';
      return copy(run);
    case 'open_question': {
      live = [run, ...Object.values(trips)].find((r) => r?.id === args.p_run)!;
      asked = PACKS[Object.keys(trips).find((k) => trips[k] === live) ?? ''] ?? 'Japan';
      const q = live.questions.find((x) => !x.done);
      if (q && !q.question) {
        q.question = QUESTIONS[q.round - 1].replace('Japan', asked).replace('Tokyo', asked);
        opened = Date.now();
      }
      const out = copy(live);
      for (const x of out.questions) if (x.question && !x.done && x.round === 1 && !live.practice) x.untimed = true;
      else if (x.question && !x.done) x.seconds_left = Math.max(0, 20 - (Date.now() - opened) / 1000);
      return out;
    }
    case 'answer_daily':
      return reply(String(args.p_guess ?? ''));
    case 'passport':
      return [
        { country_iso: 'JP', score: 5, points: 84, stamps: [48, 37, 21, 9, 4], date: day(mine() ? 0 : 1), dates: [day(143), day(143), day(139), day(98), day(41)] },
        ...Object.entries(trips).filter(([, r]) => r.finished).map(([iso, r]) => ({ country_iso: iso, score: r.score, points: r.points, stamps: [1, 2, 3, 4, 5].map((n) => r.questions.filter((q) => q.stamp === n).length), date: day(3) })),
      ] satisfies PassportCountry[];
    case 'packs':
      return Object.entries(PACKS).map(([iso, country]) => ({ country_iso: iso, country, started: !!trips[iso], finished: !!trips[iso]?.finished, score: trips[iso]?.score ?? null, points: trips[iso]?.finished ? trips[iso].points : null, left: 3 })) satisfies Pack[];
    case 'pack': {
      const iso = String(args.p_iso);
      return PACKS[iso] ? ({ country_iso: iso, country: PACKS[iso], questions: 5, left: 3, run: trips[iso] ? copy(trips[iso]) : null } satisfies Daily) : null;
    }
    case 'start_pack': {
      const iso = String(args.p_iso);
      return copy((trips[iso] ??= fresh(false)));
    }
    case 'pack_result': {
      const r = trips[String(args.p_iso)];
      return r?.finished ? ({ country_iso: String(args.p_iso), name, crest, chosen, players: 412, date: day(0), final: false, points: r.points, score: r.score, rank: 9, beat_pct: 98, stamp: Math.max(...r.questions.map((q) => q.stamp ?? 0)), mark: 'place' } satisfies DayResult) : null;
    }
    case 'trail':
      return { days: mine() ? 12 : 11, best: 19, week: [true, true, true, false, true, true, !!mine()], saved: true, companions: 6, tomorrow: { country_iso: 'IN', country: 'India', theme: 'Open house' } } satisfies Trail;
    case 'dare':
      return 'sample';
    case 'dare_view':
      return { ...person('Quiet Heron 57', 12, 18), code: 'sample', instagram: null, country_iso: 'JP', country: 'Japan', pack: false, points: 80, score: 5, mine: false, open: true, stamps: [3, 4, 5, 3, 5] } satisfies Dare;
    case 'accept_dare':
      return true;
    case 'ranking_in':
      return board(args.p_board as RankBoard, String(args.p_game), args.p_iso ? String(args.p_iso) : '');
    case 'day_result':
      return result(!!args.p_today);
    case 'new_name':
      crest = ['Falcon', 'Quokka', 'Heron', 'Lynx', 'Puffin'][++games % 5];
      if (!chosen) name = `Amber ${crest}`;
      return name;
    case 'set_identity':
      crest = String(args.p_crest);
      chosen = !!args.p_own;
      return (name = (args.p_own as string) || `${args.p_word} ${crest}`);
    case 'set_travels':
      return (showTravels = !!args.p_on);
    case 'traveller': {
      const code = String(args.p_code);
      const row = BOARDS.world.concat(BOARDS.today, BOARDS.friends).find(([n]) => n.split(' ')[1].toLowerCase() === code);
      if (!row) return null;
      const [n, points, countries, v] = row;
      const collection = ['JP', 'IN', 'EG', 'IT', 'BR', 'MX'].slice(0, countries).map((iso, i) => ({ country_iso: iso, levels: [1, 2, 3, 4, 5].filter((l) => (l * 3 + i + n.length) % 4 || l === 1) }));
      const stamps = collection.reduce((a, c) => a + c.levels.length, 0);
      return { ...person(n, 3 + (points % 41), v), bond: bonds[code] ?? 'none', stats: { points, explored: countries, stamps, legendary: collection.filter((c) => c.levels.includes(5)).length, sets: 0, collection }, mine: myStats(), my_crest: crest } satisfies Traveller;
    }
    case 'to_beat': {
      const land = sampleWorld(PACKS, trips, mine() ?? (run?.practice ? null : run)).countries.find((c) => c.country_iso === args.p_iso);
      const best = { rare: 84, pinpoint: 92, where: 76, table: 80, time: 90 };
      const games = Object.fromEntries((land?.games ?? []).map((g) => [g.game, (g.points ?? 0) >= best[g.game] ? { points: g.points!, me: true } : { points: best[g.game], me: false }]));
      return { top: { name: 'Mateo', points: 77.5, me: false }, games } satisfies ToBeat;
    }
    case 'explore':
      return sampleWorld(PACKS, trips, mine() ?? (run?.practice ? null : run));
    case 'open_game':
      return openSample(args.p_game as Exclude<GameId, 'rare'>);
    case 'answer_game':
      return answerSample(Number(args.p_play), args.p_answer as number[]);
    case 'circle': {
      const named = (bond: Bond) => Object.keys(bonds).filter((c) => bonds[c] === bond).map((c) => person(`Sunny ${c[0].toUpperCase()}${c.slice(1)}`, 12, 9));
      return { friends: named('friend'), asks: named('asks'), challenges: [] } satisfies Circle;
    }
    case 'ask_friend':
      return (bonds[String(args.p_code)] = bonds[String(args.p_code)] === 'asks' ? 'friend' : 'asked');
    case 'leave_friend':
      return (bonds[String(args.p_code)] = 'none');
    case 'challenge':
      return bonds[String(args.p_code)] === 'friend';
    case 'account':
      return { code: 'me', stats: myStats(), show_travels: showTravels, name, crest, chosen, first_name: null, google: true, photo: null, show_photo: false, home, instagram, since: day(143), saved: true, shared: false, email: 'traveller@example.com', days: 34, stamps: 119, visited: visited.length } satisfies Account;
    case 'set_home':
      home = (args.p_iso as string | null) ?? null;
      return null;
    case 'set_instagram':
      instagram = (args.p_name as string) || null;
      return instagram;
    case 'visited':
      return [...visited];
    case 'set_visited':
      visited = args.p_on ? [...new Set([...visited, args.p_iso as string])] : visited.filter((v) => v !== args.p_iso);
      return [...visited];
    default:
      return null;
  }
}
