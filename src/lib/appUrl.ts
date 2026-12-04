// Page routes. On the real site these are paths ('/app'); the single-file
// preview build sets VITE_APP_PATH='#app' and routes everything by hash.

export type Route = 'site' | 'app' | 'stake' | 'stats' | 'owner' | 'features' | 'ecosystem' | 'how' | 'commerce';

const PATHS: Record<Exclude<Route, 'site'>, string> = {
  app: 'app',
  stake: 'stake',
  stats: 'stats',
  owner: 'owner',
  features: 'features',
  ecosystem: 'ecosystem',
  how: 'how-it-works',
  commerce: 'commerce',
};

const useHash = ((import.meta.env.VITE_APP_PATH as string | undefined) || '').startsWith('#');

export const routeHref = (route: Exclude<Route, 'site'>) =>
  useHash ? `#${PATHS[route]}` : `/${PATHS[route]}`;

export const APP_URL = routeHref('app');
export const HOME_URL = useHash ? '#' : '/';

export function currentRoute(): Route {
  const path = window.location.pathname.replace(/\/+$/, '').replace(/^\//, '');
  const hash = window.location.hash.replace(/^#/, '');
  for (const [route, slug] of Object.entries(PATHS) as [Exclude<Route, 'site'>, string][]) {
    if (path === slug || hash === slug) return route;
  }
  return 'site';
}

export const isAppRoute = () => currentRoute() === 'app';
