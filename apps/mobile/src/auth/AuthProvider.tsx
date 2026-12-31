import React, { createContext, PropsWithChildren, useContext, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { Session } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from './client';
import { finishLocalSignOut } from './signOut';
const AuthContext = createContext<{ session: Session | null; loading: boolean; signOutError: string; signOut: () => Promise<void> }>({
  session: null, loading: true, signOutError: '', signOut: async () => {},
});
export const useAuth = () => useContext(AuthContext);
export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [signOutError, setSignOutError] = useState('');
  const query = useQueryClient();
  useEffect(() => {
    const auth = supabase?.auth;
    if (!auth) { setLoading(false); return; }
    let alive = true;
    auth.getSession().then(({ data }) => { if (alive) { setSession(data.session); setLoading(false); } })
      .catch(() => { if (alive) setLoading(false); });
    const { data } = auth.onAuthStateChange((_event, next) => {
      setSession(next); setLoading(false); if (!next) query.clear();
    });
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') auth.startAutoRefresh(); else auth.stopAutoRefresh();
    });
    return () => { alive = false; data.subscription.unsubscribe(); subscription.remove(); };
  }, [query]);
  async function signOut() {
    setSignOutError('');
    try {
      if (!supabase) throw new Error('Authentication is not configured.');
      await finishLocalSignOut(supabase.auth, () => { query.clear(); setSession(null); });
    } catch { setSignOutError('Sign-out did not finish. Please reconnect and try again.'); }
  }
  return <AuthContext.Provider value={{ session, loading, signOutError, signOut }}>{children}</AuthContext.Provider>;
}
