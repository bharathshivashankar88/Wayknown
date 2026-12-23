import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
);

/**
 * Preview only: signs into the shared demo account so the game works without sign-up.
 * Replaced by anonymous play before the public test.
 */
let ready: Promise<void> | null = null;
export function ensureSession(): Promise<void> {
  ready ??= (async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session) return;
    const { error } = await supabase.auth.signInWithPassword({
      email: import.meta.env.VITE_DEMO_EMAIL,
      password: import.meta.env.VITE_DEMO_PASSWORD,
    });
    if (error) throw error;
  })();
  return ready;
}
