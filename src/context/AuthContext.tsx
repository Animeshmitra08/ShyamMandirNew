import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { AuthLogin, MemberMaster } from '../Services/Api';
import { registerLogoutCallback, setAuthToken } from '../Services/AuthToken';
import { validateToken } from '../Services/JwtServices';
import { clearNotifications } from '../data/notifications';
import { clearRemoteData, toProfile } from '../data/remote';
import { cancelEventDayReminders, resetNotificationService } from '../Services/NotificationServices';
import type { Profile } from '../types';
import type { Member, LoginRequest } from '../types/Login';

const USER_KEY = 'auth_user';
const TOKEN_KEY = 'auth_jwt';

type AuthState = {
  /** true while hydrating from SecureStore */
  isLoading: boolean;
  user: Member | null;
  /** Call to perform login; throws on failure */
  login: (credentials: LoginRequest) => Promise<void>;
  /** Call to log out and wipe persisted session */
  logout: () => Promise<void>;
  /** Save changed profile fields to MemberMaster, then update the session; throws on failure */
  updateUser: (patch: Partial<Member>) => Promise<void>;
  /**
   * Re-read the signed-in member from the API and update the session (e.g. to see whether a
   * pending request has been approved). Returns the fresh record; throws if it can't be loaded.
   */
  refreshUser: () => Promise<Member>;
};

const AuthContext = createContext<AuthState>({
  isLoading: true,
  user: null,
  login: async () => {},
  logout: async () => {},
  updateUser: async () => {},
  refreshUser: async () => {
    throw new Error('Not signed in');
  },
});

export const useAuth = () => useContext(AuthContext);

/** The logged-in member in display shape, or null when signed out. */
export function useProfile(): Profile | null {
  const { user } = useAuth();
  return useMemo(() => (user ? toProfile(user) : null), [user]);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Member | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Hydrate persisted session on mount
  useEffect(() => {
    (async () => {
      try {
        const [storedToken, storedUser] = await Promise.all([
          SecureStore.getItemAsync(TOKEN_KEY),
          SecureStore.getItemAsync(USER_KEY),
        ]);

        if (storedToken && storedUser && validateToken(storedToken)) {
          const parsed: Member = JSON.parse(storedUser);
          setAuthToken(storedToken);
          setUser(parsed);
        } else {
          // Expired or missing — clean up
          await SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => {});
          await SecureStore.deleteItemAsync(USER_KEY).catch(() => {});
          setAuthToken(null);
        }
      } catch {
        setAuthToken(null);
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  const login = useCallback(async (credentials: LoginRequest) => {
    const jsonData = JSON.stringify(credentials);
    const member = await AuthLogin(jsonData);

    if (!member?.token) {
      throw new Error('Login failed: no token received');
    }

    // Persist token + user to SecureStore
    await SecureStore.setItemAsync(TOKEN_KEY, member.token);
    await SecureStore.setItemAsync(USER_KEY, JSON.stringify(member));
    clearRemoteData();
    setAuthToken(member.token);
    setUser(member);
  }, []);

  const logout = useCallback(async () => {
    setUser(null);
    setAuthToken(null);
    clearRemoteData();
    // Stop this phone receiving the member's pushes and empty their inbox.
    clearNotifications();
    resetNotificationService().catch(() => {});
    cancelEventDayReminders();
    await SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => {});
    await SecureStore.deleteItemAsync(USER_KEY).catch(() => {});
  }, []);

  // The API layer calls this on any 401 (expired / revoked token)
  useEffect(() => {
    registerLogoutCallback(() => {
      logout();
    });
  }, [logout]);

  const updateUser = useCallback(
    async (patch: Partial<Member>) => {
      if (!user) throw new Error('Not signed in');
      const { token, ...current } = user;
      const next = { ...current, ...patch, updatedBy: user.fullname, updatedOn: new Date().toISOString() };
      await MemberMaster.post(next);
      const merged: Member = { ...next, token };
      await SecureStore.setItemAsync(USER_KEY, JSON.stringify(merged));
      setUser(merged);
    },
    [user],
  );

  const refreshUser = useCallback(async () => {
    if (!user) throw new Error('Not signed in');
    // There's no single-member endpoint, so find this member in the full list.
    const fresh = (await MemberMaster.getAll()).find((m) => m.id === user.id);
    if (!fresh) throw new Error('Your membership record could not be found.');
    // Keep the session token; the list response doesn't carry one.
    const merged: Member = { ...user, ...fresh, token: user.token };
    await SecureStore.setItemAsync(USER_KEY, JSON.stringify(merged));
    setUser(merged);
    return merged;
  }, [user]);

  const value = useMemo<AuthState>(
    () => ({ isLoading, user, login, logout, updateUser, refreshUser }),
    [isLoading, user, login, logout, updateUser, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
