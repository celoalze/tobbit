export type RouteLoader = { loader: () => Promise<{ default: any }> } | null;

type ExactMap = Record<string, () => Promise<{ default: any }>>;

export const exactRouteLoaders: ExactMap = {
  '/': () => import('../../app/index'),
  '/inbox': () => import('../../app/(main)/(tabs)/inbox'),
  '/search': () => import('../../app/(main)/(tabs)/search/index'),
  '/notifications': () => import('../../app/(main)/(tabs)/notifications/index'),
  '/more': () => import('../(main)/(tabs)/more/index'),
  '/more/bookmarks': () => import('../(main)/(tabs)/more/bookmarks'),
  '/more/lists': () => import('../(main)/(tabs)/more/lists/index'),
  '/more/lists/create': () => import('../(main)/(tabs)/more/lists/create'),
  '/you': () => import('../(main)/(tabs)/you/index'),
  '/you/bookmarks': () => import('../(main)/(tabs)/you/bookmarks'),
  '/you/lists': () => import('../(main)/(tabs)/you/lists/index'),
  '/you/lists/create': () => import('../(main)/(tabs)/you/lists/create'),
  '/settings': () => import('../(main)/(tabs)/settings/index'),
  '/settings/account': () => import('../(main)/(tabs)/settings/account'),
  '/settings/edit-profile': () => import('../(main)/(tabs)/settings/edit-profile'),
  '/settings/change-password': () => import('../(main)/(tabs)/settings/change-password'),
  '/settings/email': () => import('../(main)/(tabs)/settings/email'),
  '/settings/privacy': () => import('../(main)/(tabs)/settings/privacy'),
  '/settings/moderation': () => import('../(main)/(tabs)/settings/moderation'),
  '/settings/appearance': () => import('../(main)/(tabs)/settings/appearance'),
  '/settings/accessibility': () => import('../(main)/(tabs)/settings/accessibility'),
  '/settings/languages': () => import('../(main)/(tabs)/settings/languages'),
  '/settings/help': () => import('../(main)/(tabs)/settings/help'),
  '/settings/about': () => import('../(main)/(tabs)/settings/about'),
};

export function matchExactRoute(path: string) {
  // Primeiro tenta match exato
  if (exactRouteLoaders[path]) {
    return exactRouteLoaders[path];
  }

  // Match para rotas de perfil dinâmicas
  if (path.startsWith('/profile/') && path.split('/').length === 3) {
    return () => import('../../app/(main)/(tabs)/profile/[actor]/index');
  }

  // Match para rotas de perfil com @
  if (path.startsWith('/@') && path.split('/').length === 2) {
    return () => import('../../app/(main)/(tabs)/[handle]');
  }

  // Match para rotas de post dentro do perfil via @
  if (path.startsWith('/@') && path.split('/').length === 4 && path.split('/')[2] === 'post') {
    return () => import('../../app/(main)/(tabs)/[handle]/post/[rkey]');
  }

  // Match para rotas de post dentro do perfil
  if (path.startsWith('/profile/') && path.split('/').length === 5 && path.split('/')[3] === 'post') {
    return () => import('../../app/(main)/(tabs)/profile/[actor]/post/[rkey]');
  }



  // Match para rotas de post dinâmicas
  if (path.startsWith('/post/') && path.split('/').length === 3) {
    return () => import('../../app/(main)/(tabs)/post/[uri]/index');
  }

  // Match dynamic settings routes
  if (path.startsWith('/settings/') && path.split('/').length === 3) {
    const settingPath = path.split('/')[2];
    const fullPath = `/settings/${settingPath}`;
    return exactRouteLoaders[fullPath] ?? null;
  }

  // Match for dynamic lists routes under /more and /you
  if (path.startsWith('/more/lists/') && path.split('/').length === 3) {
    return () => import('../(main)/(tabs)/more/lists/[uri]');
  }

  if (path.startsWith('/you/lists/') && path.split('/').length === 3) {
    return () => import('../(main)/(tabs)/you/lists/[uri]');
  }

  return null;
}

/** tiny helper to split path to parent/child */
export function splitParentChild(path: string) {
  const segs = path.split('/').filter(Boolean);
  if (segs.length <= 1) return { parent: path, child: null };
  const parent = `/${segs[0]}`;
  return { parent, child: path };
}
