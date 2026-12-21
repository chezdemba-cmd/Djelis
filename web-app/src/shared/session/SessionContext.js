"use client";

import { createContext, useContext, useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  refreshSession, clearClientAuth, openSession, closeSession,
  currentUserRole, removeLegacyTokens, getAccessToken,
} from '@/shared/auth/authClient';

const SessionContext = createContext();

const ADMIN_ROLES = ['ADMIN', 'SUPERADMIN'];

export function SessionProvider({ children }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [currentProfile, setCurrentProfile] = useState(() => {
    if (typeof window === 'undefined') return null;
    try {
      return JSON.parse(localStorage.getItem('currentProfile') || 'null');
    } catch {
      return null;
    }
  });
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();
  const sessionChanges = useRef(0);
  const channel = useRef(null);

  useEffect(() => {
    removeLegacyTokens();
    let cancelled = false;

    const checkAuth = async () => {
      const version = sessionChanges.current;
      const stale = () => cancelled || sessionChanges.current !== version;
      try {
        const check = () => fetch('/api/auth/me', { cache: 'no-store' });
        let res = await check();
        if (stale()) return;
        if (res.status === 401 && await refreshSession()) res = await check();
        const session = res.ok ? await res.json() : null;
        if (stale()) return;
        setIsAuthenticated(Boolean(session?.authenticated));
        setIsAdmin(Boolean(session?.authenticated && ADMIN_ROLES.includes(session.role)));
        if (res.status === 401) {
          setCurrentProfile(null);
          clearClientAuth();
        }
      } catch {
        if (!stale()) setIsAuthenticated(false);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    checkAuth();

    // Informer les autres onglets d'un changement de compte sans partager de jeton.
    if (typeof BroadcastChannel !== 'undefined') {
      channel.current = new BroadcastChannel('djelis-session');
      channel.current.onmessage = ({ data }) => {
        sessionChanges.current++;
        clearClientAuth({ allowRefresh: data === 'login' });
        setCurrentProfile(null);
        setIsAdmin(false);
        setIsAuthenticated(false);
        if (data === 'login') checkAuth();
      };
    }

    // Renouvellement opportuniste quand l'onglet redevient visible.
    const onVisible = () => {
      if (document.visibilityState === 'visible') getAccessToken();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      channel.current?.close();
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  const login = async (token, refreshToken) => {
    sessionChanges.current++;
    await openSession(token, refreshToken);
    channel.current?.postMessage('login');
    setIsAuthenticated(true);
    setIsAdmin(ADMIN_ROLES.includes(currentUserRole()));
  };

  const logout = async () => {
    sessionChanges.current++;
    try {
      await closeSession();
    } catch (e) {
      console.error(e);
    } finally {
      channel.current?.postMessage('logout');
      setIsAuthenticated(false);
      setIsAdmin(false);
      setCurrentProfile(null);
      try {
        localStorage.removeItem('currentProfile');
      } catch {
        /* ignore */
      }
      router.push('/');
    }
  };

  const selectProfile = (profile) => {
    setCurrentProfile(profile);
    try {
      if (profile) localStorage.setItem('currentProfile', JSON.stringify(profile));
      else localStorage.removeItem('currentProfile');
    } catch {
      /* ignore */
    }
  };

  return (
    <SessionContext.Provider value={{
      isAuthenticated,
      isAdmin,
      currentProfile,
      isLoading,
      login,
      logout,
      selectProfile
    }}>
      {children}
    </SessionContext.Provider>
  );
}

export const useSession = () => useContext(SessionContext);
