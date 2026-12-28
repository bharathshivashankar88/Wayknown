/** The four newer games in the sample version, for Japan. The real ones are played on the server. */
import type { Explore, GameId, GameReply, GameState, GameView, Run, Show } from './api';

type Id = Exclude<GameId, 'rare'>;
/** Samples, never used in the real game */
const SETS: Record<Id, { show: Show; right: number | number[] }[]> = {
  pinpoint: [
    { show: { ask: 'Watch the sun come up from Mount Fuji.' }, right: [35.36, 138.73] },
    { show: { ask: 'Bow to the deer in Nara.' }, right: [34.685, 135.843] },
    { show: { ask: 'See the snow sculptures in Sapporo.' }, right: [43.062, 141.354] },
    { show: { ask: 'Ride the old tram in Nagasaki.' }, right: [32.75, 129.877] },
    { show: { ask: 'Find the red gate standing in the sea at Miyajima.' }, right: [34.296, 132.32] },
  ],
  where: [
    { show: { src: 'jp-3', options: ['Fushimi Inari', 'Nikko', 'Kamakura', 'Meiji Shrine'] }, right: 0 },
    { show: { src: 'jp-4', options: ['Hakone', 'Takayama', 'Shirakawa-go', 'Otaru'] }, right: 2 },
    { show: { src: 'jp-2', options: ['Osaka', 'Tokyo', 'Nagoya', 'Yokohama'] }, right: 1 },
    { show: { src: 'jp-5', options: ['Arashiyama', 'Aokigahara', 'Kumano', 'Yakushima'] }, right: 3 },
    { show: { src: 'jp-1', options: ['Mount Fuji', 'Mount Aso', 'Sakurajima', 'Mount Yotei'] }, right: 0 },
  ],
  table: [
    { show: { name: 'Miso soup', about: 'On the breakfast tray, still steaming', options: ['Coconut milk', 'Fermented soybean paste', 'Beef stock', 'Fish and kelp stock', 'Rice vinegar'] }, right: [1, 3] },
    { show: { name: 'Takoyaki', about: 'Hot from the iron on a street in Osaka', options: ['Octopus', 'Rice paper', 'Minced beef', 'Chickpeas', 'Wheat batter'] }, right: [0, 4] },
    { show: { name: 'Okonomiyaki', about: 'Flipped on the grill in front of you', options: ['Puff pastry', 'Lentils', 'Cabbage', 'Batter', 'Coconut milk'] }, right: [2, 3] },
    { show: { name: 'Unadon', about: 'In a lacquer bowl, on a hot summer day', options: ['Soba noodles', 'Grilled eel', 'Tuna', 'Rice', 'Curry sauce'] }, right: [1, 3] },
    { show: { name: 'Daifuku', about: 'Soft, round and dusted white', options: ['Sweet bean paste', 'Condensed milk', 'Filo pastry', 'Sticky rice', 'Marzipan'] }, right: [0, 3] },
  ],
  time: [{ show: { moments: ['The first railway runs to Yokohama', 'The Great Buddha of Nara opens its eyes', 'The bullet train sets off from Tokyo', 'The Tokugawa shoguns begin their rule', 'Storms scatter the Mongol fleet'] }, right: [3, 0, 4, 2, 1] }],
};
const plays: Partial<Record<Id, GameView & { opened: number }>> = {};
const out = (v: GameView & { opened: number }): GameView => structuredClone({ ...v, waited: (Date.now() - v.opened) / 1000 });

export function openSample(id: Id): GameView {
  const v = (plays[id] ??= { play: 900 + Object.keys(plays).length, game: id, country_iso: 'JP', country: 'Japan', parts: 5, part: 0, marks: [], show: null, waited: null, tries: 0, held: [], points: null, finished: false, left: 2, opened: 0 });
  if (!v.show && !v.finished) Object.assign(v, { show: SETS[id][v.part].show, opened: Date.now() });
  return out(v);
}

export function answerSample(play: number, answer: number | number[]): GameReply {
  const v = Object.values(plays).find((p) => p.play === play)!;
  const { right } = SETS[v.game][v.part];
  const given = answer as number[];
  let points = 0;
  const say: Partial<GameReply> = {};
  if (v.game === 'pinpoint') {
    const [a, b] = right as number[];
    const rad = Math.PI / 180;
    const x = Math.sin(((a - given[0]) * rad) / 2) ** 2 + Math.cos(a * rad) * Math.cos(given[0] * rad) * Math.sin(((b - given[1]) * rad) / 2) ** 2;
    const km = 12742 * Math.asin(Math.sqrt(x));
    points = km <= 40 ? 50 : km <= 90 ? 40 : km <= 160 ? 30 : km <= 260 ? 20 : km <= 450 ? 10 : 0;
    Object.assign(say, { km: Math.round(km), spot: points === 50 });
  } else if (v.game === 'where') {
    if (answer === right) points = (50 - 10 * Math.min(4, Math.floor(Math.max(0, (Date.now() - v.opened) / 1000 - 2) / 4))) / (v.tries + 1);
    else if (!v.tries) {
      Object.assign(v, { tries: 1, held: [answer] });
      return { again: true, game: out(v) };
    }
  } else if (v.game === 'table') {
    say.right = given.filter((i) => (right as number[]).includes(i));
    points = [0, 10, 50][say.right.length];
  } else {
    const held = given.flatMap((p, i) => (p === (right as number[])[i] ? [i] : []));
    if (!v.tries && held.length < 5) {
      Object.assign(v, { tries: 1, held });
      return { again: true, game: out(v) };
    }
    v.marks = given.map((_, i) => (!v.tries ? 50 : v.held.includes(i) ? 50 : held.includes(i) ? 25 : 0));
    points = v.marks.reduce((a, b) => a + b);
    say.right = v.marks.flatMap((m, i) => (m ? [i] : []));
  }
  if (v.game !== 'time') v.marks.push(points);
  Object.assign(v, { part: v.part + 1, show: null, tries: 0, held: [] });
  if (v.part === SETS[v.game].length) Object.assign(v, { finished: true, points: v.marks.reduce((a, b) => a + b) });
  return { ...say, points, game: out(v) };
}

const IDS: Id[] = ['pinpoint', 'where', 'table', 'time'];
/** The other countries carry sample results */
const DONE: Record<string, (number | null)[]> = { IN: [230, 210, 200, 175], IT: [190, 160, 225, 150], EG: [170, null, 225, 125], BR: [120, null, 150, 100], MX: [140, null, 175, 200] };
export function sampleWorld(names: Record<string, string>, trips: Record<string, Run>, today: Run | null): Explore {
  const rare = (r: Run | null | undefined): GameState => ({ game: 'rare', state: r?.finished ? 'done' : r ? 'going' : 'new', ever: !!r?.finished, best: r?.finished ? r.points : null, points: r?.finished ? r.points : null, left: 3 });
  const japan = IDS.map((id): GameState => {
    const v = plays[id];
    return { game: id, state: v?.finished ? 'done' : v ? 'going' : 'new', ever: !!v?.finished, best: v?.points ?? null, points: v?.points ?? null, left: 2 };
  });
  const countries = [
    { country_iso: 'JP', country: 'Japan', games: [rare(today), ...japan] },
    ...Object.entries(names).map(([iso, country]) => ({
      country_iso: iso,
      country,
      games: [rare(trips[iso]), ...IDS.map((id, i): GameState => ({ game: id, state: id === 'where' && 'EGBRMX'.includes(iso) ? 'soon' : 'done', ever: DONE[iso][i] !== null, best: DONE[iso][i], points: DONE[iso][i] ?? 0, left: 2 }))],
    })),
  ];
  const earned = [today, ...Object.values(trips)].reduce((a, r) => a + (r?.finished ? 2 * r.points : 0), 0) + IDS.reduce((a, id) => a + (plays[id]?.points ?? 0), 0);
  return { points: 6840 + earned, today: 'JP', saved: true, countries };
}
