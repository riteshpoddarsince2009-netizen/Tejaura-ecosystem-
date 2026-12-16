import { useCallback, useEffect, useState } from 'react';
import type { Route } from './types.ts';

function parseHash(hash: string): Route {
  const value = hash.replace(/^#\/?/, '');
  const [path, query] = value.split('?');
  const parts = (path ?? '').split('/').filter(Boolean);

  if (parts[0] === 'projects') {
    return { name: 'projects', id: parts[1] };
  }
  if (parts[0] === 'agents') {
    return {
      name: 'agents',
      id: parts[1],
      tab: query?.includes('tab=models') ? 'models' : 'agents',
    };
  }
  if (parts[0] === 'approvals') {
    return { name: 'approvals' };
  }
  if (parts[0] === 'settings') {
    return { name: 'settings' };
  }
  if (parts[0] === 'vault') {
    return { name: 'vault' };
  }
  return { name: 'chat', id: parts[0] === 'chat' ? parts[1] : undefined };
}

export function useHashRoute(): [Route, (path: string) => void] {
  const [route, setRoute] = useState<Route>(() =>
    parseHash(typeof window === 'undefined' ? '' : window.location.hash),
  );

  useEffect(() => {
    const onHashChange = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((path: string) => {
    const next = path.startsWith('#') ? path : `#${path}`;
    if (window.location.hash === next) {
      setRoute(parseHash(next));
      return;
    }
    window.location.hash = next;
  }, []);

  return [route, navigate];
}
