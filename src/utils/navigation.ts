import type { PageRoute } from '../components/Navbar';

export function routeToHash(route: PageRoute): string {
  switch (route.page) {
    case 'home':
      return '#/';
    case 'accounts':
      return '#/accounts';
    case 'account-detail':
      return `#/account/${encodeURIComponent(route.idOrSlug)}`;
    case 'sensitivity':
      return '#/sensitivity';
    case 'sensitivity-detail':
      return `#/sensitivity/${encodeURIComponent(route.idOrSlug)}`;
    case 'diamonds':
      return '#/diamonds';
    case 'sell':
      return '#/sell';
    case 'track':
      return route.initialCode
        ? `#/track?code=${encodeURIComponent(route.initialCode)}`
        : '#/track';
    case 'support':
      return '#/support';
    case 'dashboard':
      return route.tab
        ? `#/dashboard?tab=${encodeURIComponent(route.tab)}`
        : '#/dashboard';
    case 'admin':
      return route.tab
        ? `#/admin?tab=${encodeURIComponent(route.tab)}`
        : '#/admin';
    case 'legal':
      return `#/${route.doc}`;
    default:
      return '#/';
  }
}

export function hashToRoute(rawHash: string): PageRoute {
  const cleaned = (rawHash || '').replace(/^#/, '');
  if (!cleaned || cleaned === '/') return { page: 'home' };

  const [pathPart, queryPart = ''] = cleaned.split('?');
  const path = pathPart.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(queryPart);

  if (path === '/accounts') return { page: 'accounts' };
  if (path.startsWith('/account/')) {
    const idOrSlug = decodeURIComponent(path.slice('/account/'.length));
    return idOrSlug ? { page: 'account-detail', idOrSlug } : { page: 'accounts' };
  }
  if (path === '/sensitivity') return { page: 'sensitivity' };
  if (path.startsWith('/sensitivity/')) {
    const idOrSlug = decodeURIComponent(path.slice('/sensitivity/'.length));
    return idOrSlug ? { page: 'sensitivity-detail', idOrSlug } : { page: 'sensitivity' };
  }
  if (path === '/diamonds') return { page: 'diamonds' };
  if (path === '/sell') return { page: 'sell' };
  if (path === '/track') {
    const initialCode = params.get('code') || undefined;
    return { page: 'track', initialCode };
  }
  if (path === '/support') return { page: 'support' };
  if (path === '/dashboard') {
    const tab = params.get('tab') || undefined;
    return { page: 'dashboard', tab };
  }
  if (path === '/admin') {
    const tab = params.get('tab') || undefined;
    return { page: 'admin', tab };
  }
  if (path === '/terms') return { page: 'legal', doc: 'terms' };
  if (path === '/privacy') return { page: 'legal', doc: 'privacy' };

  return { page: 'home' };
}

export function routeKey(route: PageRoute): string {
  return routeToHash(route);
}
