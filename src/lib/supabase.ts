import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
);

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
  ready ??= (async () => {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    // Already a traveller of their own
    if (user && user.email !== DEMO_EMAIL) return;

    // New visitor, or someone still on the shared demo account: become an anonymous traveller
    const anon = await supabase.auth.signInAnonymously();
    if (!anon.error) return;

    if (user) return; // keep the demo session they already have
    const { error } = await supabase.auth.signInWithPassword({
      email: DEMO_EMAIL ?? '',
      password: import.meta.env.VITE_DEMO_PASSWORD,
    });
    if (error) throw error;
  })();
  return ready;
}
