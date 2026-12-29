import { useSyncExternalStore } from 'react';

import { DEMO, LINK } from './brand';
import type { Stats } from './api';

/** The 24 engraved animals, and the words that go before them. The server knows the same two lists. */
export const ANIMALS = ['Heron', 'Fox', 'Dolphin', 'Ibex', 'Crane', 'Tiger', 'Otter', 'Puffin', 'Camel', 'Whale', 'Panda', 'Toucan', 'Albatross', 'Condor', 'Falcon', 'Gecko', 'Kingfisher', 'Koala', 'Lynx', 'Pelican', 'Quokka', 'Swallow', 'Tern', 'Turtle'];
export const WORDS = ['Amber', 'Bold', 'Bright', 'Calm', 'Coral', 'Curious', 'Daring', 'Drifting', 'Early', 'Gentle', 'Golden', 'Happy', 'Indigo', 'Jade', 'Lucky', 'Merry', 'Quiet', 'Roaming', 'Silver', 'Sunny', 'Swift', 'Wandering', 'Wild', 'Windy'];

/** Earned for good, from the first step to the whole world. */
export const TITLES: { name: string; how: string; need: number; have: (s: Stats) => number }[] = [
  { name: 'Wayfarer', how: 'Explore your first country', need: 1, have: (s) => s.explored },
  { name: 'Pathfinder', how: 'Explore 5 countries', need: 5, have: (s) => s.explored },
  { name: 'Cartographer', how: 'Complete 10 stamp collections', need: 10, have: (s) => s.sets },
  { name: 'Globetrotter', how: 'Explore 20 countries', need: 20, have: (s) => s.explored },
  { name: 'Legendary Explorer', how: 'Earn 25 Legendary stamps', need: 25, have: (s) => s.legendary },
  { name: 'World Wanderer', how: 'Explore 100 countries', need: 100, have: (s) => s.explored },
];
export const titleOf = (s: Stats) => TITLES.filter((t) => t.have(s) >= t.need).at(-1)?.name ?? 'New traveller';

/** The player's own animal, for the corner of every page. Kept on the device so it is there at once. */
const KEY = DEMO ? 'wayknown-demo:crest' : 'wayknown:crest';
let crest = '';
try {
  crest = localStorage.getItem(KEY) ?? '';
} catch {
  // private windows: it arrives with the account
}
const ears = new Set<() => void>();
export const rememberCrest = (now: string) => {
  if (!now || now === crest) return;
  crest = now;
  try {
    localStorage.setItem(KEY, now);
  } catch {
    // as above
  }
  ears.forEach((f) => f());
};
export const useCrest = () =>
  useSyncExternalStore(
    (f) => {
      ears.add(f);
      return () => ears.delete(f);
    },
    () => crest,
  );

export const profileLink = (code: string) => `${LINK}${DEMO ? '?demo' : ''}#/t/${code}`;
/** Sends an invitation to be friends: the phone's share menu, or the clipboard. Returns what to say, if anything. */
export async function invite(name: string, code: string): Promise<string> {
  const text = `${DEMO ? 'Sample: ' : ''}I travel as ${name} on Wayknown, a daily travel game. Be my friend there and let’s compare journeys: ${profileLink(code)}`;
  try {
    if (matchMedia('(pointer: coarse)').matches && navigator.share) await navigator.share({ text });
    else {
      await navigator.clipboard.writeText(text);
      return 'Invitation copied. Paste it in any chat.';
    }
  } catch (e) {
    if ((e as Error).name !== 'AbortError') return profileLink(code);
  }
  return '';
}
