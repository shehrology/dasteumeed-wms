import React, { createContext, useContext, useState, useEffect, useCallback, useRef, ReactNode } from 'react';
import { supabase } from '../lib/supabase/client';
import type { Session, User } from '@supabase/supabase-js';
import type { Profile, UserRole } from '../types';
import { getUserProfile } from '../lib/auth/auth';
import { clearLocalActivity, isLocalSessionExpired, markLocalActivity } from '../lib/auth/sessionGuard';

interface AuthContextType {
  user: User | null;
  profile: Profile | null;
  session: Session | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  hasRole: (roles: UserRole[]) => boolean;
  isAdmin: boolean;
  isFinance: boolean;
  isPresident: boolean;
  isStaff: boolean;
  isManagement: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const currentUserIdRef = useRef<string | null>(null);

  const fetchProfile = useCallback(async (userId: string): Promise<Profile | null> => {
    try {
      const profileData = await getUserProfile(userId);
      setProfile(profileData);
      return profileData;
    } catch (error) {
      console.error('Failed to fetch profile:', error);
      setProfile(null);
      return null;
    }
  }, []);

  const signOut = useCallback(async () => {
    try {
      await supabase.auth.signOut({ scope: 'local' });
    } catch {
      // Ignore remote logout errors so local state still clears cleanly
    }
    try { sessionStorage.removeItem('deu_2fa_verified'); } catch {}
    clearLocalActivity();
    currentUserIdRef.current = null;
    setSession(null);
    setUser(null);
    setProfile(null);
  }, []);

  useEffect(() => {
    let mounted = true;

    const initAuth = async () => {
      try {
        const { data: { session: currentSession } } = await supabase.auth.getSession();
        if (!mounted) return;
        const currentUser = currentSession?.user ?? null;

        if (currentUser && isLocalSessionExpired()) {
          await signOut();
          if (mounted) setLoading(false);
          if (window.location.pathname !== '/login') {
            window.location.replace('/login?reason=timeout');
          }
          return;
        }

        if (currentUser) {
          markLocalActivity();
        }

        currentUserIdRef.current = currentUser?.id ?? null;
        setSession(currentSession);
        setUser(currentUser);
        if (currentUser) {
          await fetchProfile(currentUser.id);
        }
      } catch (error) {
        console.error('Auth init error:', error);
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    void initAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, newSession) => {
      if (!mounted) return;

      if (event === 'TOKEN_REFRESHED' || event === 'INITIAL_SESSION') {
        setSession(newSession);
        return;
      }

      if (event === 'SIGNED_OUT') {
        clearLocalActivity();
        currentUserIdRef.current = null;
        setSession(null);
        setUser(null);
        setProfile(null);
        return;
      }

      const nextUser = newSession?.user ?? null;
      const nextUserId = nextUser?.id ?? null;

      if (nextUserId && nextUserId === currentUserIdRef.current) {
        setSession(newSession);
        return;
      }

      currentUserIdRef.current = nextUserId;
      setSession(newSession);
      setUser(nextUser);
      if (nextUser) {
        markLocalActivity();
        void fetchProfile(nextUser.id);
      } else {
        clearLocalActivity();
        setProfile(null);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [fetchProfile, signOut]);

  const signIn = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      return { error: new Error(error.message) };
    }
    const nextUser = data.user ?? null;
    currentUserIdRef.current = nextUser?.id ?? null;
    setSession(data.session);
    setUser(nextUser);
    if (nextUser) {
      markLocalActivity();
      void supabase.rpc('touch_user_activity', { p_is_login: true }).then(() => {}, () => {});
      await fetchProfile(nextUser.id);
    }
    return { error: null };
  };

  const refreshProfile = async () => {
    if (user) {
      await fetchProfile(user.id);
    }
  };

  const hasRole = (roles: UserRole[]) => {
    return profile ? roles.includes(profile.role) : false;
  };

  // Real-activity 1-hour automatic session timeout (Admin, President, Finance)
  useEffect(() => {
    if (!user?.id) return;
    let lastLocalUpdate = Date.now();
    let lastDbPing = Date.now();

    const handleActivity = () => {
      const now = Date.now();
      if (now - lastLocalUpdate >= 30 * 1000) {
        lastLocalUpdate = now;
        markLocalActivity(now);
      }
      if (now - lastDbPing >= 5 * 60 * 1000) {
        lastDbPing = now;
        void supabase.rpc('touch_user_activity', { p_is_login: false });
      }
    };

    const events = ['click', 'keydown', 'mousemove', 'scroll', 'touchstart'];
    events.forEach((evt) => window.addEventListener(evt, handleActivity, { passive: true }));

    const expiryTimer = window.setInterval(async () => {
      if (isLocalSessionExpired()) {
        await signOut();
        if (window.location.pathname !== '/login') {
          window.location.replace('/login?reason=timeout');
        }
      }
    }, 30 * 1000);

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, handleActivity));
      window.clearInterval(expiryTimer);
    };
  }, [user?.id, signOut]);

  const value: AuthContextType = {
    user,
    profile,
    session,
    loading,
    signIn,
    signOut,
    refreshProfile,
    hasRole,
    isAdmin: profile?.role === 'admin',
    isFinance: profile?.role === 'finance_officer',
    isPresident: profile?.role === 'president',
    isStaff: profile?.role === 'finance_officer' || profile?.role === 'president',
    isManagement: profile?.role === 'admin' || profile?.role === 'president',
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export { type Session, type User } from '@supabase/supabase-js';
export { type Profile, type UserRole } from '../lib/auth/auth';
