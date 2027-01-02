import { createClient } from '@supabase/supabase-js';

import { DEMO } from './brand';
import { unkeep } from './kept';

const URL_ = import.meta.env.VITE_SUPABASE_URL as string;
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;

// PKCE: after Google, only a one-time code comes back in the address, never the session itself
export const supabase = createClient(URL_, KEY, { auth: { flowType: 'pkce' } });

/**
 * Everyone who plays does so as their own anonymous traveller, so today's board ranks real people.
 * The session is kept in this browser, so the same phone or laptop stays the same player
 * until they save their passport with Google.
 */
let ready: Promise<void> | null = null;
export function ensureSession(): Promise<void> {
  ready ??= signIn().catch((e) => {
    ready = null; // so "Try again" can
    throw e;
  });
  return ready;
}

/** Already a traveller of their own. Browsers still holding the old shared preview login are not. */
export async function known(): Promise<boolean> {
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  return !!user && (!!user.is_anonymous || !!user.app_metadata.providers?.includes('google'));
}

async function signIn() {
  if (await known()) return;
  const { error } = await supabase.auth.signInAnonymously();
  if (error) throw error;
}

/** Whether Google is switched on for this project. Without it the browser would land on an error page. */
export async function googleReady(): Promise<boolean> {
  if (DEMO) return false;
  const r = await fetch(`${URL_}/auth/v1/settings`, { headers: { apikey: KEY } });
  return r.ok && (await r.json()).external?.google === true;
}

const back = () => ({ redirectTo: location.origin + location.pathname });

/** Adds Google to the traveller on this device. Same player, same stamps, now on any device. */
export async function saveWithGoogle() {
  if (DEMO) return; // the visitor's real player stays as it is
  const { error } = await supabase.auth.linkIdentity({ provider: 'google', options: back() });
  if (error) throw error;
}

/** Opens a passport saved earlier. This device then shows that one. */
export async function openWithGoogle() {
  if (DEMO) return; // the visitor's real player stays as it is
  unkeep();
  const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: back() });
  if (error) throw error;
}

/** Forgets the player on this device only. */
export async function leave() {
  if (DEMO) return; // the visitor's real player stays as it is
  unkeep();
  await supabase.auth.signOut({ scope: 'local' });
}
