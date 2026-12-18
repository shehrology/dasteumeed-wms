import React, { createContext, useContext, useState, useEffect, useCallback, useRef, ReactNode } from 'react';
import { supabase } from '../lib/supabase/client';
import type { Session, User } from '@supabase/supabase-js';
import type { Profile, UserRole } from '../types';
import { getUserProfile } from '../lib/auth/auth';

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

  useEffect(() => {
    let mounted = true;

    const initAuth = async () => {
      try {
        const { data: { session: currentSession } } = await supabase.auth.getSession();
        if (!mounted) return;
        const currentUser = currentSession?.user ?? null;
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

      // Tab switch par aane wale token refresh events ko ignore karein
      if (event === 'TOKEN_REFRESHED' || event === 'INITIAL_SESSION') {
        setSession(newSession);
        return;
      }

      if (event === 'SIGNED_OUT') {
        currentUserIdRef.current = null;
        setSession(null);
        setUser(null);
        setProfile(null);
        return;
      }

      const nextUser = newSession?.user ?? null;
      const nextUserId = nextUser?.id ?? null;

      // Agar wahi user pehle se logged in hai to dobara profile fetch ya reload na karein
      if (nextUserId && nextUserId === currentUserIdRef.current) {
        setSession(newSession);
        return;
      }

      currentUserIdRef.current = nextUserId;
      setSession(newSession);
      setUser(nextUser);
      if (nextUser) {
        void fetchProfile(nextUser.id);
      } else {
        setProfile(null);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [fetchProfile]);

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
      try {
        await supabase.rpc('touch_user_activity', { p_is_login: true });
      } catch {
        // Non-blocking activity timestamp update
      }
      await fetchProfile(nextUser.id);
    }
    return { error: null };
  };

  const signOut = async () => {
    try {
      await supabase.auth.signOut({ scope: 'local' });
    } catch {
      // Ignore remote logout errors so local state still clears cleanly
    }
    currentUserIdRef.current = null;
    setSession(null);
    setUser(null);
    setProfile(null);
  };

  const refreshProfile = async () => {
    if (user) {
      await fetchProfile(user.id);
    }
  };

  const hasRole = (roles: UserRole[]) => {
    return profile ? roles.includes(profile.role) : false;
  };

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
    isFinance: profile?.role === 'finance',
    isPresident: profile?.role === 'president',
    isStaff: profile?.role === 'finance' || profile?.role === 'president',
    isManagement: profile?.role === 'admin' || profile?.role === 'president',
  };

  useEffect(() => {
    if (!user?.id) return;
    let lastPing = Date.now();
    const pingActivity = () => {
      const now = Date.now();
      if (now - lastPing < 5 * 60 * 1000) return;
      lastPing = now;
      void supabase.rpc('touch_user_activity', { p_is_login: false });
    };
    const events = ['click', 'keydown', 'scroll'];
    events.forEach((evt) => window.addEventListener(evt, pingActivity, { passive: true }));
    return () => {
      events.forEach((evt) => window.removeEventListener(evt, pingActivity));
    };
  }, [user?.id]);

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
