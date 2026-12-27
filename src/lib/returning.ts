/**
 * Google sends the player back to the bare address with ?code= or ?error= added.
 * Runs before the app draws: remembers any error, and lands on the profile page.
 */
export type Trouble = 'taken' | 'failed' | null;
export let trouble: Trouble = null;

const q = new URLSearchParams(location.search);
const hash = new URLSearchParams(location.hash.replace(/^#/, ''));
const error = q.get('error_code') ?? hash.get('error_code') ?? q.get('error') ?? hash.get('error');

if (error) {
  // access_denied: they closed Google's window, which needs no message
  trouble = error === 'identity_already_exists' ? 'taken' : error === 'access_denied' ? null : 'failed';
  history.replaceState(null, '', `${location.pathname}#/profile/settings`);
} else if (q.has('code')) {
  history.replaceState(null, '', `${location.pathname}${location.search}#/profile`); // supabase-js trades the code in, then removes it
}
