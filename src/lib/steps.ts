import { DEMO } from './brand';

/** How many people get how far in a day. The server keeps one number for each step and nothing about who.
 *  Each step counts once a day on a device; our own visits don't count once #team has been opened there. */
export type Step = 'arrive' | 'start' | 'answer' | 'finish' | 'share';
const KEY = 'wayknown:steps';
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
type Kept = { since: string; day: string; did: Step[]; team?: boolean };

export function count(step: Step) {
  if (DEMO || navigator.webdriver) return;
  let kept: Kept;
  try {
    kept = JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? { since: today(), day: '', did: [] };
    if (location.hash === '#team') kept.team = true;
    if (kept.day !== today()) kept = { ...kept, day: today(), did: [] };
    if (kept.did.includes(step)) return;
    kept.did.push(step);
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    return; // a private window: not counted, rather than counted many times
  }
  if (kept.team) return;
  import('./supabase').then(({ supabase }) => supabase.rpc('count_step', { p_step: step, p_fresh: kept.since === kept.day })).then(undefined, () => {});
}

/** Someone who stays three seconds with the page in front of them has arrived. */
let waited = 0;
const t = setInterval(() => {
  if (document.visibilityState !== 'visible' || ++waited < 3) return;
  clearInterval(t);
  count('arrive');
}, 1000);
