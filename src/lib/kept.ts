import { DEMO } from './brand';
import type { Daily, Explore } from './api';

/** What this device showed last, so that Home and a country are there at once while the server is asked how things stand now.
 *  Only for the same day, and never a running game: its question and clock must be fresh. */
type Kept = { day: string; daily: Daily; all: Explore };
const KEY = 'wayknown:last-seen';
const day = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

export function recall(): Kept | null {
  if (DEMO) return null;
  try {
    const k = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Kept | null;
    return k?.day === day() && k.all.today === k.daily.country_iso ? k : null;
  } catch {
    return null;
  }
}
export function keep(daily: Daily, all: Explore) {
  if (DEMO) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ day: day(), daily: { ...daily, run: null }, all }));
  } catch {
    // a private window, or a full one: the next visit waits a moment longer
  }
}
/** Another player is about to use this device. */
export function unkeep() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // nothing was kept
  }
}
