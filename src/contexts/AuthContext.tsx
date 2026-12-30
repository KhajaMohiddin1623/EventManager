import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type { Session } from '@supabase/supabase-js';
import { getSupabaseClient, isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  hasPermission as checkPerm,
  isInternalStaff as checkInternalStaff,
  isOwner as checkOwner,
  isPresenter as checkPresenter,
  isStaffUser as checkStaffUser,
} from '../lib/permissions';
import type { BusinessSettings, PermissionKey, UserProfile } from '../types/database';
import { useTheme } from './ThemeContext';

interface AuthContextValue {
  session: Session | null;
  profile: UserProfile | null;
  settings: BusinessSettings | null;
  loading: boolean;
  authError: string | null;
  isConfigured: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (input: {
    fullName: string;
    phone: string;
    email: string;
    password: string;
    role: 'manager' | 'staff' | 'presenter';
  }) => Promise<{ error: string | null; needsEmailConfirm: boolean }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  hasPermission: (permission: PermissionKey) => boolean;
  isOwner: boolean;
  isPresenter: boolean;
  isStaffUser: boolean;
  isInternalStaff: boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [settings, setSettings] = useState<BusinessSettings | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [authError, setAuthError] = useState<string | null>(null);
  const { setTheme } = useTheme();

  const fetchUserData = useCallback(
    async (userId: string) => {
      const sb = getSupabaseClient();
      setAuthError(null);

      const [profileRes, settingsRes] = await Promise.all([
        sb.from('profiles').select('*').eq('id', userId).single(),
        sb.from('business_settings').select('*').eq('id', 1).maybeSingle(),
      ]);

      if (profileRes.error) {
        setAuthError(profileRes.error.message);
        setProfile(null);
      } else {
        const userProfile = profileRes.data as UserProfile;
        setProfile(userProfile);
        if (userProfile.theme_preference) {
          setTheme(userProfile.theme_preference);
        }
      }

      if (!settingsRes.error && settingsRes.data) {
        setSettings(settingsRes.data as BusinessSettings);
      }
    },
    [setTheme]
  );

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth.getSession().then(async ({ data, error }) => {
      if (!mounted) return;
      if (error) {
        setAuthError(error.message);
        setLoading(false);
        return;
      }
      setSession(data.session);
      if (data.session?.user) {
        await fetchUserData(data.session.user.id);
      }
      if (mounted) setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession?.user) {
        fetchUserData(nextSession.user.id).catch((err: unknown) => {
          setAuthError(err instanceof Error ? err.message : 'Failed to load profile');
        });
      } else {
        setProfile(null);
        setSettings(null);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [fetchUserData]);

  const signIn = async (email: string, password: string): Promise<{ error: string | null }> => {
    if (!isSupabaseConfigured || !supabase) {
      return { error: 'Supabase environment variables are not configured.' };
    }
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message };
    if (data.user) {
      await fetchUserData(data.user.id);
    }
    return { error: null };
  };

  const signUp = async (input: {
    fullName: string;
    phone: string;
    email: string;
    password: string;
    role: 'manager' | 'staff' | 'presenter';
  }): Promise<{ error: string | null; needsEmailConfirm: boolean }> => {
    if (!isSupabaseConfigured || !supabase) {
      return {
        error: 'Supabase environment variables are not configured.',
        needsEmailConfirm: false,
      };
    }
    const { data, error } = await supabase.auth.signUp({
      email: input.email.trim(),
      password: input.password,
      options: {
        data: {
          full_name: input.fullName.trim(),
          phone: input.phone.trim(),
          role: input.role,
        },
      },
    });
    if (error) return { error: error.message, needsEmailConfirm: false };
    const needsEmailConfirm = !data.session;
    if (data.user && data.session) {
      await fetchUserData(data.user.id);
    }
    return { error: null, needsEmailConfirm };
  };

  const signOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
  };

  const refreshProfile = async () => {
    if (session?.user) {
      await fetchUserData(session.user.id);
    }
  };

  const hasPermission = (permission: PermissionKey) => checkPerm(profile, permission);

  return (
    <AuthContext.Provider
      value={{
        session,
        profile,
        settings,
        loading,
        authError,
        isConfigured: isSupabaseConfigured,
        signIn,
        signUp,
        signOut,
        refreshProfile,
        hasPermission,
        isOwner: checkOwner(profile),
        isPresenter: checkPresenter(profile),
        isStaffUser: checkStaffUser(profile),
        isInternalStaff: checkInternalStaff(profile),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
