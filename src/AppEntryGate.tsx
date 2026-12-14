import React, { useState, useEffect, useCallback } from 'react';
import { AuthPage } from './components/AuthPage';
import { authService, type AuthUser } from './services/authService';
import { useAuth } from './context/AuthContext';
import type { PublicRoute } from './components/public/PublicPages';

function normalizePublicRoute(pathname: string): PublicRoute | null {
  const cleaned = (pathname || '/').replace(/\/+$/, '') || '/';
  if (
    cleaned === '/features' ||
    cleaned === '/guide' ||
    cleaned === '/privacy' ||
    cleaned === '/terms'
  ) {
    return cleaned;
  }
  return null;
}

const LazyApp = React.lazy(() => import('./App'));
const LazyPublicPages = React.lazy(() =>
  import('./components/public/PublicPages').then(({ PublicPages }) => ({ default: PublicPages }))
);

function readInitialLockOnStartup(): boolean {
  try {
    const saved = localStorage.getItem('aipodium_preferences');
    if (saved) {
      const parsed = JSON.parse(saved);
      return parsed?.security?.lockOnStartup !== false;
    }
  } catch {}
  return true;
}

export function AppEntryGate() {
  const auth = useAuth();
  const [publicRoute, setPublicRoute] = useState<PublicRoute | null>(() =>
    typeof window !== 'undefined' ? normalizePublicRoute(window.location.pathname) : null
  );
  const [unlockedPayload, setUnlockedPayload] = useState<{
    user: AuthUser;
    vaultKey?: string;
  } | null>(null);
  const [shouldLoadWorkspace, setShouldLoadWorkspace] = useState<boolean>(() => {
    const existingUser = auth.currentUser || authService.getCurrentUser();
    const lockOnStartup = readInitialLockOnStartup();
    return Boolean(existingUser && !lockOnStartup);
  });

  const navigatePublic = useCallback((path: string) => {
    const targetPath = path.startsWith('/') ? path : `/${path}`;
    if (typeof window !== 'undefined' && window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setPublicRoute(normalizePublicRoute(targetPath));
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePopState = () => {
      setPublicRoute(normalizePublicRoute(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  if (shouldLoadWorkspace) {
    return (
      <React.Suspense
        fallback={
          <div className="h-[100dvh] w-full bg-[var(--bg-main,#0D0F14)] flex items-center justify-center text-xs text-[var(--text-muted,#94A3B8)]">
            워크스페이스를 불러오는 중...
          </div>
        }
      >
        <LazyApp initialAuthPayload={unlockedPayload} />
      </React.Suspense>
    );
  }

  if (publicRoute) {
    return (
      <React.Suspense
        fallback={<div className="min-h-screen w-full bg-[var(--bg-main,#0D0F14)]" aria-busy="true" />}
      >
        <LazyPublicPages route={publicRoute} onNavigate={navigatePublic} />
      </React.Suspense>
    );
  }

  return (
    <AuthPage
      onNavigatePublic={navigatePublic}
      onAuthenticated={(user, vaultKey) => {
        setUnlockedPayload({ user, vaultKey });
        setShouldLoadWorkspace(true);
      }}
    />
  );
}
