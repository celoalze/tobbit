export type RouteLoader = { loader: () => Promise<{ default: any }> } | null;

type ExactMap = Record<string, () => Promise<{ default: any }>>;

export const exactRouteLoaders: ExactMap = {
  '/inbox': () => import('../../app/(main)/(tabs)/inbox'),
  '/search': () => import('../../app/(main)/(tabs)/search'),
  '/notifications': () => import('../../app/(main)/(tabs)/notifications'),
  '/more': () => import('../../app/(main)/(tabs)/more'),
  '/settings': () => import('../../app/(main)/(tabs)/settings/index'),
  '/settings/account': () => import('../../app/(main)/(tabs)/settings/account'),
  '/settings/privacy': () => import('../../app/(main)/(tabs)/settings/privacy'),
  '/settings/moderation': () => import('../../app/(main)/(tabs)/settings/moderation'),
  '/settings/appearance': () => import('../../app/(main)/(tabs)/settings/appearance'),
  '/settings/accessibility': () => import('../../app/(main)/(tabs)/settings/accessibility'),
  '/settings/languages': () => import('../../app/(main)/(tabs)/settings/languages'),
  '/settings/help': () => import('../../app/(main)/(tabs)/settings/help'),
  '/settings/about': () => import('../../app/(main)/(tabs)/settings/about'),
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



  // Match para rotas de post dinâmicas
  if (path.startsWith('/post/') && path.split('/').length === 3) {
    return () => import('../../app/(main)/(tabs)/post/[uri]/index');
  }

  // Match for dynamic settings routes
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
