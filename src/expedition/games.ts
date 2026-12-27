import { useSyncExternalStore } from 'react';

/** The Daily Five, for now in the sample version only: nothing here reaches the server.
 *  Its questions sit in the page, so they are samples and must never be used in the real game. */
export type Id = 'rare' | 'pinpoint' | 'where' | 'table' | 'time';
export const GAMES: { id: Id; name: string; about: string; href: string }[] = [
  { id: 'rare', name: 'Rare Finds', about: 'Say what few others would', href: '#/play' },
  { id: 'pinpoint', name: 'Pinpoint', about: 'Drop a pin on the map', href: '#/expedition/pinpoint' },
  { id: 'where', name: 'Where in the World?', about: 'Name it before the mist clears', href: '#/expedition/where' },
  { id: 'table', name: 'Local Table', about: 'Pick what goes in the dish', href: '#/expedition/table' },
  { id: 'time', name: 'Time Traveller', about: 'Put five moments in order', href: '#/expedition/time' },
];
export const FULL = 250;
export const art = (name: string) => `${import.meta.env.BASE_URL}art/expedition/${name}.webp`;

/** Points for each of a game's five parts, 0 to 50 */
type Results = Partial<Record<Id, number[]>>;
let results: Results = {};
const listeners = new Set<() => void>();
export const finish = (id: Id, marks: number[]) => {
  results = { ...results, [id]: marks };
  listeners.forEach((l) => l());
};
export const useResults = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => results,
  );
export const sum = (marks: number[]) => marks.reduce((a, b) => a + b, 0);

export const PLACES = [
  { ask: 'Watch the sun come up from Mount Fuji.', at: [35.36, 138.73] },
  { ask: 'Bow to the deer in Nara.', at: [34.685, 135.843] },
  { ask: 'See the snow sculptures in Sapporo.', at: [43.062, 141.354] },
  { ask: 'Ride the old tram in Nagasaki.', at: [32.75, 129.877] },
  { ask: 'Find the red gate standing in the sea at Miyajima.', at: [34.296, 132.32] },
] as const;

export const PAINTINGS = [
  { src: 'jp-3', options: ['Fushimi Inari', 'Nikko', 'Kamakura', 'Meiji Shrine'], right: 0 },
  { src: 'jp-4', options: ['Hakone', 'Takayama', 'Shirakawa-go', 'Otaru'], right: 2 },
  { src: 'jp-2', options: ['Osaka', 'Tokyo', 'Nagoya', 'Yokohama'], right: 1 },
  { src: 'jp-5', options: ['Arashiyama', 'Aokigahara', 'Kumano', 'Yakushima'], right: 3 },
  { src: 'jp-1', options: ['Mount Fuji', 'Mount Aso', 'Sakurajima', 'Mount Yotei'], right: 0 },
];

export const DISHES = [
  { name: 'Miso soup', about: 'On the breakfast tray, still steaming', options: ['Coconut milk', 'Fermented soybean paste', 'Beef stock', 'Fish and kelp stock', 'Rice vinegar'], right: [1, 3] },
  { name: 'Takoyaki', about: 'Hot from the iron on a street in Osaka', options: ['Octopus', 'Rice paper', 'Minced beef', 'Chickpeas', 'Wheat batter'], right: [0, 4] },
  { name: 'Okonomiyaki', about: 'Flipped on the grill in front of you', options: ['Puff pastry', 'Lentils', 'Cabbage', 'Batter', 'Coconut milk'], right: [2, 3] },
  { name: 'Unadon', about: 'In a lacquer bowl, on a hot summer day', options: ['Soba noodles', 'Grilled eel', 'Tuna', 'Rice', 'Curry sauce'], right: [1, 3] },
  { name: 'Daifuku', about: 'Soft, round and dusted white', options: ['Sweet bean paste', 'Condensed milk', 'Filo pastry', 'Sticky rice', 'Marzipan'], right: [0, 3] },
];

/** Earliest first */
export const MOMENTS = ['The Great Buddha of Nara opens its eyes', 'Storms scatter the Mongol fleet', 'The Tokugawa shoguns begin their rule', 'The first railway runs to Yokohama', 'The bullet train sets off from Tokyo'];
export const SHUFFLED = [3, 0, 4, 2, 1];
