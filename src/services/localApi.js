import { supabase } from '../lib/supabase';

export async function invokeLocalApi(functionName, body) {
  if (!supabase) throw new Error('Supabase is not configured. Check VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.');
  const { data, error } = await supabase.auth.getSession();
  const accessToken = data?.session?.access_token;
  if (error || !accessToken) throw new Error('Your login session is missing or expired. Please sign in again.');
  const response = await fetch(`/api/${encodeURIComponent(functionName)}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify(body ?? {}),
  });
  const raw = await response.text();
  let result = {};
  try { result = raw ? JSON.parse(raw) : {}; } catch { throw new Error(`Local API returned an invalid response (HTTP ${response.status}).`); }
  if (!response.ok) throw new Error(result.error || `Local API failed (HTTP ${response.status}).`);
  if (result.error) throw new Error(result.error);
  return result;
}
