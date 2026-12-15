import { useCallback, useEffect, useState } from 'react';

/** Which workflow is open: a saved id, an unsaved new one, or nothing chosen yet. */
export type Route = { kind: 'workflow'; id: number } | { kind: 'new' } | { kind: 'none' };

export function parseHash(hash: string): Route {
  const saved = /^#\/workflows\/(\d+)$/.exec(hash);
  if (saved) return { kind: 'workflow', id: Number(saved[1]) };
  if (hash === '#/new') return { kind: 'new' };
  return { kind: 'none' };
}

export function routeHash(route: Route): string {
  if (route.kind === 'workflow') return `#/workflows/${route.id}`;
  if (route.kind === 'new') return '#/new';
  return '';
}

/** Keeps the open workflow in the URL so a reload or shared link opens the same one. */
export function useHashRoute(): [Route, (route: Route, options?: { replace?: boolean }) => void] {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));

  useEffect(() => {
    const onHashChange = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((next: Route, options?: { replace?: boolean }) => {
    const hash = routeHash(next);
    const url = `${window.location.pathname}${window.location.search}${hash}`;
    if (options?.replace) {
      window.history.replaceState(null, '', url);
    } else {
      window.history.pushState(null, '', url);
    }
    setRoute(next);
  }, []);

  return [route, navigate];
}
