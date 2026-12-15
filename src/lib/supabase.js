import { createClient } from '@supabase/supabase-js';

// Vite embeds VITE_* variables during the build. Netlify variables therefore
// require a fresh deploy after they are added or changed.
const env = import.meta.env ?? {};
const url = String(env.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
const key = String(
  env.VITE_SUPABASE_ANON_KEY ??
  env.VITE_SUPABASE_PUBLISHABLE_KEY ??
  ''
).trim();

const validUrl = (() => {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' &&
      (parsed.hostname.endsWith('.supabase.co') || parsed.hostname.endsWith('.supabase.in'));
  } catch {
    return false;
  }
})();
const validKey = Boolean(key) && !/YOUR_|PLACEHOLDER|CHANGE_ME/i.test(key);

export const isSupabaseConfigured = validUrl && validKey;
export const supabaseConfigError = isSupabaseConfigured
  ? ''
  : 'Supabase configuration is missing from this deployment. In Netlify, set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (or VITE_SUPABASE_PUBLISHABLE_KEY), then run Clear cache and deploy.';

export const supabase = isSupabaseConfigured
  ? createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export async function initializeSupabase() {
  return isSupabaseConfigured;
}
