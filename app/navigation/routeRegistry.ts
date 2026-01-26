export type RouteLoader = { loader: () => Promise<{ default: any }> } | null;

type ExactMap = Record<string, () => Promise<{ default: any }>>;

export const exactRouteLoaders: ExactMap = {
  '/inbox': () => import('../../app/(tabs)/inbox'),
  '/search': () => import('../../app/(tabs)/search'),
  '/notifications': () => import('../../app/(tabs)/notifications'),
  '/settings': () => import('../(tabs)/settings/index'),
  '/settings/account': () => import('../(tabs)/settings/account'),
  '/settings/privacy': () => import('../(tabs)/settings/privacy'),
  '/settings/moderation': () => import('../(tabs)/settings/moderation'),
  '/settings/appearance': () => import('../(tabs)/settings/appearance'),
  '/settings/accessibility': () => import('../(tabs)/settings/accessibility'),
  '/settings/languages': () => import('../(tabs)/settings/languages'),
  '/settings/help': () => import('../(tabs)/settings/help'),
  '/settings/about': () => import('../(tabs)/settings/about'),
};

export function matchExactRoute(path: string) {
  // Primeiro tenta match exato
  if (exactRouteLoaders[path]) {
    return exactRouteLoaders[path];
  }

  // Match para rotas de perfil dinâmicas
  if (path.startsWith('/profile/') && path.split('/').length === 3) {
    return () => import('../../app/profile/[actor]/index');
  }



  // Match para rotas de post dinâmicas
  if (path.startsWith('/post/') && path.split('/').length === 3) {
    return () => import('../../app/post/[uri]/index');
  }

  // Match dynamic settings routes
  if (path.startsWith('/settings/') && path.split('/').length === 3) {
    const settingPath = path.split('/')[2];
    const fullPath = `/settings/${settingPath}`;
    return exactRouteLoaders[fullPath] ?? null;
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
