import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { AgentDescriptor, PageId, PeerProfile, StudentTwin } from '../types/skillora';

interface SystemStatus {
  persistenceMode: string;
  supabaseConfigured: boolean;
  geminiConfigured: boolean;
  appUrl?: string;
  agents: AgentDescriptor[];
}

function detectInitialShareSlug(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const querySlug = params.get('share')?.trim();
  if (querySlug) return querySlug;
  const match = window.location.pathname.match(/^\/share\/([^/]+)\/?$/);
  if (match?.[1]) return decodeURIComponent(match[1]);
  return null;
}

interface SkilloraContextValue {
  twin: StudentTwin | null;
  authToken: string | null;
  activePage: PageId;
  setActivePage: (page: PageId) => void;
  pendingPage: PageId | null;
  startJourney: (targetPage?: PageId) => void;
  publicShareSlug: string | null;
  openPublicSharePreview: (slug: string) => void;
  closePublicShare: () => void;
  getSharedAppUrl: () => string;
  getPublicShareUrl: (slug: string) => string;
  peers: PeerProfile[];
  systemStatus: SystemStatus | null;
  globalError: string | null;
  clearError: () => void;
  setError: (msg: string) => void;
  apiFetch: <T>(url: string, options?: RequestInit) => Promise<T>;
  loginUser: (email: string, password: string) => Promise<void>;
  signupUser: (name: string, email: string, password: string) => Promise<void>;
  logoutUser: () => Promise<void>;
  enterExampleMode: (targetPage?: PageId) => Promise<void>;
  isExampleStudent: boolean;
  updateTwinState: (nextTwin: StudentTwin) => void;
  refreshPeers: () => Promise<void>;
  isBooting: boolean;
}

const SkilloraContext = createContext<SkilloraContextValue | undefined>(undefined);

export const SkilloraProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [twin, setTwin] = useState<StudentTwin | null>(null);
  const [activePage, setActivePage] = useState<PageId>('landing');
  const [pendingPage, setPendingPage] = useState<PageId | null>(null);
  const [publicShareSlug, setPublicShareSlug] = useState<string | null>(() =>
    detectInitialShareSlug()
  );
  const [peers, setPeers] = useState<PeerProfile[]>([]);
  const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [isBooting, setIsBooting] = useState<boolean>(() => !detectInitialShareSlug());

  const clearError = useCallback(() => setGlobalError(null), []);
  const setError = useCallback((msg: string) => setGlobalError(msg), []);

  const getSharedAppUrl = useCallback(() => {
    if (typeof window !== 'undefined' && window.location.origin) {
      return window.location.origin.replace(/\/$/, '');
    }
    return systemStatus?.appUrl || '';
  }, [systemStatus?.appUrl]);

  const getPublicShareUrl = useCallback(
    (slug: string) => {
      const base = getSharedAppUrl();
      return `${base}/?share=${encodeURIComponent(slug)}`;
    },
    [getSharedAppUrl]
  );

  const openPublicSharePreview = useCallback((slug: string) => {
    setPublicShareSlug(slug);
    if (typeof window !== 'undefined') {
      const url = `/?share=${encodeURIComponent(slug)}`;
      window.history.pushState({}, '', url);
    }
  }, []);

  const closePublicShare = useCallback(() => {
    setPublicShareSlug(null);
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', '/');
    }
  }, []);

  const apiFetch = useCallback(
    async <T,>(url: string, options: RequestInit = {}): Promise<T> => {
      const headers = new Headers(options.headers);
      if (!headers.has('Content-Type') && options.body) {
        headers.set('Content-Type', 'application/json');
      }
      if (authToken) {
        headers.set('Authorization', `Bearer ${authToken}`);
      }
      const res = await fetch(url, { ...options, headers, credentials: 'include' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const message = (data as { error?: string }).error || `Request failed (${res.status})`;
        throw new Error(message);
      }
      return data as T;
    },
    [authToken]
  );

  const loadPeers = useCallback(async (token?: string | null) => {
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch('/api/peers', { headers, credentials: 'include' });
    const data = await res.json().catch(() => ({}));
    if (Array.isArray(data.peers)) setPeers(data.peers);
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setPublicShareSlug(detectInitialShareSlug());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (publicShareSlug) {
      setIsBooting(false);
      return;
    }
    let active = true;

    Promise.all([
      fetch('/api/system/status', { credentials: 'omit' })
        .then((r) => r.json())
        .then((data: SystemStatus) => {
          if (active) setSystemStatus(data);
        })
        .catch(() => {}),
      fetch('/api/auth/session', { credentials: 'include' })
        .then((r) => r.json())
        .then(async (data: { authenticated?: boolean; twin?: StudentTwin | null; token?: string }) => {
          if (!active) return;
          if (data.authenticated && data.twin) {
            const nextToken = data.token ?? null;
            setAuthToken(nextToken);
            setTwin(data.twin);
            setActivePage('dashboard');
            await loadPeers(nextToken).catch(() => {});
          } else {
            setAuthToken(null);
          }
        })
        .catch(() => {}),
    ]).finally(() => {
      if (active) setIsBooting(false);
    });
    return () => {
      active = false;
    };
  }, [loadPeers, publicShareSlug]);

  const enterExampleMode = useCallback(
    async (targetPage: PageId = 'dashboard') => {
      setGlobalError(null);
      const res = await fetch('/api/auth/guest', {
        method: 'POST',
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load example student.');
      setAuthToken(data.token ?? null);
      setTwin(data.twin);
      await loadPeers(data.token).catch(() => {});
      setPendingPage(null);
      setActivePage(targetPage);
    },
    [loadPeers]
  );

  const startJourney = useCallback(
    (targetPage: PageId = 'dashboard') => {
      setPublicShareSlug(null);
      if (twin) {
        setPendingPage(null);
        setActivePage(targetPage);
      } else {
        void enterExampleMode(targetPage).catch(() => {
          setPendingPage(targetPage);
          setActivePage('auth');
        });
      }
    },
    [enterExampleMode, twin]
  );

  const refreshPeers = useCallback(async () => {
    if (!twin && !authToken) return;
    await loadPeers(authToken);
  }, [authToken, twin, loadPeers]);

  const loginUser = useCallback(
    async (email: string, password: string) => {
      setGlobalError(null);
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Login failed.');
      setAuthToken(data.token);
      setTwin(data.twin);
      await loadPeers(data.token).catch(() => {});
      const destination = pendingPage && pendingPage !== 'landing' && pendingPage !== 'auth' ? pendingPage : 'dashboard';
      setPendingPage(null);
      setActivePage(destination);
    },
    [loadPeers, pendingPage]
  );

  const signupUser = useCallback(
    async (name: string, email: string, password: string) => {
      setGlobalError(null);
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ name, email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Signup failed.');
      setAuthToken(data.token);
      setTwin(data.twin);
      await loadPeers(data.token).catch(() => {});
      const destination = pendingPage && pendingPage !== 'landing' && pendingPage !== 'auth' ? pendingPage : 'dashboard';
      setPendingPage(null);
      setActivePage(destination);
    },
    [loadPeers, pendingPage]
  );

  const logoutUser = useCallback(async () => {
    const res = await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
      headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
    }).catch(() => null);
    const data = res ? await res.json().catch(() => ({})) : {};
    if (data?.twin) {
      setAuthToken(data.token ?? null);
      setTwin(data.twin);
      await loadPeers(data.token).catch(() => {});
      setPendingPage(null);
      setActivePage('dashboard');
      return;
    }
    await enterExampleMode('dashboard').catch(() => {
      setAuthToken(null);
      setTwin(null);
      setPeers([]);
      setPendingPage(null);
      setActivePage('landing');
    });
  }, [authToken, enterExampleMode, loadPeers]);

  const updateTwinState = useCallback((nextTwin: StudentTwin) => {
    setTwin(nextTwin);
  }, []);

  const isExampleStudent = twin?.id === 'student-example-demo';

  return (
    <SkilloraContext.Provider
      value={{
        twin,
        authToken,
        activePage,
        setActivePage,
        pendingPage,
        startJourney,
        publicShareSlug,
        openPublicSharePreview,
        closePublicShare,
        getSharedAppUrl,
        getPublicShareUrl,
        peers,
        systemStatus,
        globalError,
        clearError,
        setError,
        apiFetch,
        loginUser,
        signupUser,
        logoutUser,
        enterExampleMode,
        isExampleStudent,
        updateTwinState,
        refreshPeers,
        isBooting,
      }}
    >
      {children}
    </SkilloraContext.Provider>
  );
};

export function useSkillora(): SkilloraContextValue {
  const ctx = useContext(SkilloraContext);
  if (!ctx) {
    throw new Error('useSkillora must be used inside SkilloraProvider');
  }
  return ctx;
}
