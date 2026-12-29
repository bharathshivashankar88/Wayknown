import type { Explore, GameId, GameState } from '../lib/api';

/** The five games that open in every country. Rare Finds has a page of its own; the other four are in Play.tsx. */
export const GAMES: { id: GameId; name: string; about: string }[] = [
  { id: 'rare', name: 'Rare Finds', about: 'Find a rare answer' },
  { id: 'pinpoint', name: 'Pinpoint', about: 'Drop a pin on the map' },
  { id: 'where', name: 'Where in the World?', about: 'Name the misty place' },
  { id: 'table', name: 'Local Table', about: 'Pick what goes in it' },
  { id: 'time', name: 'Time Traveller', about: 'Put moments in order' },
];
export const FULL = 100;
/** The Way Score of a country: the best go at each of its games, averaged. Out of 100, at most one decimal; a game not played yet counts as nothing. */
export const wayScore = (games: GameState[]) => Math.round((open(games).reduce((a, g) => a + (g.best ?? 0), 0) / open(games).length) * 10) / 10;
export const art = (name: string) => `${import.meta.env.BASE_URL}art/expedition/${name}.webp`;
export const wide = (iso: string) => art(`${iso.toLowerCase()}-wide`);
export const nameOf = (id: GameId) => GAMES.find((g) => g.id === id)!.name;
export const count = (n: number) => n.toLocaleString('en-IN');

/** There is something to play in it now */
export const ready = (g: GameState) => g.state === 'new' || g.state === 'going';
/** Games with questions; the others are still being written */
export const open = (games: GameState[]) => games.filter((g) => g.state !== 'soon');
/** Every open game played at least once: the postcard is whole and the Expedition stamp is earned */
export const whole = (games: GameState[]) => open(games).every((g) => g.ever);
export const land = (all: Explore, iso: string) => all.countries.find((c) => c.country_iso === iso);
export const homeOf = (iso: string, all: Explore) => (iso === all.today ? '#/today' : `#/c/${iso}`);
export const hrefOf = (iso: string, id: GameId, all: Explore) => (id === 'rare' ? (iso === all.today ? '#/play' : `#/c/${iso}/play`) : `#/c/${iso}/${id}`);
