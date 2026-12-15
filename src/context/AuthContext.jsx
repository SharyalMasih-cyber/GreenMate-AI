import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(Boolean(isSupabaseConfigured));

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setSession(null);
      setLoading(false);
      return undefined;
    }

    let alive = true;
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (alive) {
        setSession(nextSession ?? null);
        setLoading(false);
      }
    });

    // Catch configuration/network failures so the login screen never stays
    // behind an endless loading screen.
    supabase.auth.getSession()
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) console.error('GREENMATE session check:', error.message);
        setSession(data?.session ?? null);
      })
      .catch((error) => {
        if (alive) {
          console.error('GREENMATE could not restore session:', error);
          setSession(null);
        }
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
      listener?.subscription?.unsubscribe();
    };
  }, []);

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      configured: isSupabaseConfigured,
    }),
    [session, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
