import { createClient } from '@supabase/supabase-js';

const URL_ = import.meta.env.VITE_SUPABASE_URL as string;
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;

// PKCE: after Google, only a one-time code comes back in the address, never the session itself
export const supabase = createClient(URL_, KEY, { auth: { flowType: 'pkce' } });

const DEMO_EMAIL = import.meta.env.VITE_DEMO_EMAIL as string | undefined;

/**
 * Every visitor plays as their own anonymous traveller, so today's board ranks real people.
 * The session is kept in this browser, so the same phone or laptop stays the same player.
 *
 * Fallback for previews: if anonymous sign-in is switched off in Supabase, the shared demo
 * account is used instead (every visitor then counts as one player).
 */
let ready: Promise<void> | null = null;
export function ensureSession(): Promise<void> {
  ready ??= signIn().catch((e) => {
    ready = null; // so "Try again" can
    throw e;
  });
  return ready;
}

async function signIn() {
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  // Already a traveller of their own
  if (user && user.email !== DEMO_EMAIL) return;

  // New visitor, or someone still on the shared demo account: become an anonymous traveller
  const anon = await supabase.auth.signInAnonymously();
  if (!anon.error) return;

  if (user) return; // keep the demo session they already have
  if (!DEMO_EMAIL) throw anon.error;
  const { error } = await supabase.auth.signInWithPassword({ email: DEMO_EMAIL, password: import.meta.env.VITE_DEMO_PASSWORD });
  if (error) throw error;
}

/** Whether Google is switched on for this project. Without it the browser would land on an error page. */
export async function googleReady(): Promise<boolean> {
  const r = await fetch(`${URL_}/auth/v1/settings`, { headers: { apikey: KEY } });
  return r.ok && (await r.json()).external?.google === true;
}

const back = () => ({ redirectTo: location.origin + location.pathname });

/** Adds Google to the traveller on this device. Same player, same stamps, now on any device. */
export async function saveWithGoogle() {
  const { error } = await supabase.auth.linkIdentity({ provider: 'google', options: back() });
  if (error) throw error;
}

/** Opens a passport saved earlier. This device then shows that one. */
export async function openWithGoogle() {
  const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: back() });
  if (error) throw error;
}

/** Forgets the player on this device only. */
export async function leave() {
  await supabase.auth.signOut({ scope: 'local' });
}
