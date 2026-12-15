import { createClient } from '@supabase/supabase-js';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
}

/** Validate the caller's Supabase access token without using a service-role key. */
export async function requireAuthenticatedUser(request) {
  const authorization = request.headers.get('authorization') || '';
  const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return { ok: false, status: 401, error: 'Please sign in again to use this AI feature.' };

  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || 'https://mzeqtzyivclhrtpqpmqp.supabase.co').trim();
  const anonKey = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim();
  if (!supabaseUrl || !anonKey) return { ok: false, status: 503, error: 'SERVER is missing SUPABASE_ANON_KEY (or VITE_SUPABASE_ANON_KEY). Add the Supabase anon/public key in the .env file.' };

  try {
    const client = createClient(supabaseUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
    const { data, error } = await client.auth.getUser(token);
    if (error || !data?.user) return { ok: false, status: 401, error: 'Your login session is invalid or expired. Sign in again and retry.' };
    return { ok: true, user: data.user };
  } catch (error) {
    console.error('Supabase token verification failed:', error);
    return { ok: false, status: 502, error: 'Could not verify your Supabase login session. Please retry.' };
  }
}

export { corsHeaders };
