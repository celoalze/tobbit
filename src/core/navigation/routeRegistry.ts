export type RouteLoader = { loader: () => Promise<{ default: any }> } | null;

type ExactMap = Record<string, () => Promise<{ default: any }>>;

export const exactRouteLoaders: ExactMap = {
  '/inbox': () => import('../../app/(tabs)/inbox'),
  '/search': () => import('../../app/(tabs)/search'),
  '/notifications': () => import('../../app/(tabs)/notifications'),
  '/more': () => import('../../app/(tabs)/more'),
  '/settings': () => import('../../app/(tabs)/settings/index'),
  '/settings/account': () => import('../../app/(tabs)/settings/account'),
  '/settings/privacy': () => import('../../app/(tabs)/settings/privacy'),
  '/settings/moderation': () => import('../../app/(tabs)/settings/moderation'),
  '/settings/appearance': () => import('../../app/(tabs)/settings/appearance'),
  '/settings/accessibility': () => import('../../app/(tabs)/settings/accessibility'),
  '/settings/languages': () => import('../../app/(tabs)/settings/languages'),
  '/settings/help': () => import('../../app/(tabs)/settings/help'),
  '/settings/about': () => import('../../app/(tabs)/settings/about'),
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
