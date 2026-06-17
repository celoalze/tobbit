import { getLogicalParent, isDetailRoute, classifyRoute, safeGoBack } from './navigation';
import { Platform } from 'react-native';

describe('Navigation Utilities', () => {
  describe('getLogicalParent', () => {
    test('resolves post routes to their profile parent', () => {
      expect(getLogicalParent('/@handle/post/rkey')).toBe('/@handle');
      expect(getLogicalParent('/profile/did:plc:123/post/rkey')).toBe('/profile/did:plc:123');
    });

    test('resolves profile sub-routes to the profile page', () => {
      expect(getLogicalParent('/@handle/followers')).toBe('/@handle');
      expect(getLogicalParent('/profile/did:plc:123/following')).toBe('/profile/did:plc:123');
    });

    test('resolves profile routes to inbox', () => {
      expect(getLogicalParent('/@handle')).toBe('/inbox');
      expect(getLogicalParent('/profile/did:plc:123')).toBe('/inbox');
    });

    test('resolves lists sub-routes to parent lists', () => {
      expect(getLogicalParent('/lists/create')).toBe('/lists');
      expect(getLogicalParent('/you/lists/create')).toBe('/you/lists');
      expect(getLogicalParent('/more/lists/123')).toBe('/more/lists');
    });

    test('resolves settings sub-routes to settings', () => {
      expect(getLogicalParent('/settings/account')).toBe('/settings');
      expect(getLogicalParent('/settings/privacy')).toBe('/settings');
    });

    test('resolves root or inbox to inbox', () => {
      expect(getLogicalParent('/')).toBe('/inbox');
      expect(getLogicalParent('/inbox')).toBe('/inbox');
    });
  });

  describe('isDetailRoute', () => {
    test('identifies profiles and posts as detail routes', () => {
      expect(isDetailRoute('/@handle')).toBe(true);
      expect(isDetailRoute('/profile/did:plc:123')).toBe(true);
      expect(isDetailRoute('/post/123')).toBe(true);
    });

    test('identifies settings sub-routes as detail routes', () => {
      expect(isDetailRoute('/settings/account')).toBe(true);
    });

    test('identifies primary section routes as non-detail', () => {
      expect(isDetailRoute('/')).toBe(false);
      expect(isDetailRoute('/inbox')).toBe(false);
      expect(isDetailRoute('/search')).toBe(false);
      expect(isDetailRoute('/settings')).toBe(false);
      expect(isDetailRoute('/bookmarks')).toBe(false);
      expect(isDetailRoute('/lists')).toBe(false);
      expect(isDetailRoute('/more/lists')).toBe(false);
    });
  });

  describe('safeGoBack', () => {
    let mockRouter: any;

    beforeEach(() => {
      mockRouter = {
        canGoBack: jest.fn(),
        back: jest.fn(),
        replace: jest.fn(),
      };
    });

    test('calls router.back if canGoBack is true', () => {
      mockRouter.canGoBack.mockReturnValue(true);
      safeGoBack(mockRouter);
      expect(mockRouter.back).toHaveBeenCalled();
      expect(mockRouter.replace).not.toHaveBeenCalled();
    });

    test('calls router.replace with fallback if provided and canGoBack is false', () => {
      mockRouter.canGoBack.mockReturnValue(false);
      safeGoBack(mockRouter, '/custom-fallback');
      expect(mockRouter.back).not.toHaveBeenCalled();
      expect(mockRouter.replace).toHaveBeenCalledWith('/custom-fallback');
    });

    test('calls router.replace with logical parent if currentPath is provided and canGoBack is false', () => {
      mockRouter.canGoBack.mockReturnValue(false);
      safeGoBack(mockRouter, undefined, '/@handle/post/rkey');
      expect(mockRouter.back).not.toHaveBeenCalled();
      expect(mockRouter.replace).toHaveBeenCalledWith('/@handle');
    });

    test('falls back to /inbox if no fallback or currentPath is provided and canGoBack is false', () => {
      mockRouter.canGoBack.mockReturnValue(false);
      safeGoBack(mockRouter);
      expect(mockRouter.back).not.toHaveBeenCalled();
      expect(mockRouter.replace).toHaveBeenCalledWith('/inbox');
    });

    test('bypasses router.back and calls replace on any detail route even if canGoBack is true', () => {
      mockRouter.canGoBack.mockReturnValue(true);
      safeGoBack(mockRouter, undefined, '/@handle/post/rkey');

      expect(mockRouter.back).not.toHaveBeenCalled();
      expect(mockRouter.replace).toHaveBeenCalledWith('/@handle');
    });
  });

  describe('classifyRoute', () => {
    it('classifies root as inbox', () => {
        expect(classifyRoute('/')).toBe('inbox');
    });

    it('classifies /inbox as inbox', () => {
        expect(classifyRoute('/inbox')).toBe('inbox');
    });

    it('classifies /inbox with route groups as inbox', () => {
        expect(classifyRoute('/(main)/(tabs)/inbox')).toBe('inbox');
    });

    it('classifies /search as section', () => {
        expect(classifyRoute('/search')).toBe('section');
    });

    it('classifies /notifications as section', () => {
        expect(classifyRoute('/notifications')).toBe('section');
    });

    it('classifies /messages as section', () => {
        expect(classifyRoute('/messages')).toBe('section');
    });

    it('classifies /liked as section', () => {
        expect(classifyRoute('/liked')).toBe('section');
    });

    it('classifies /bookmarks as section', () => {
        expect(classifyRoute('/bookmarks')).toBe('section');
    });

    it('classifies /lists as section', () => {
        expect(classifyRoute('/lists')).toBe('section');
    });

    it('classifies /settings as section', () => {
        expect(classifyRoute('/settings')).toBe('section');
    });

    it('classifies /you as section', () => {
        expect(classifyRoute('/you')).toBe('section');
    });

    it('classifies /more as section', () => {
        expect(classifyRoute('/more')).toBe('section');
    });

    it('classifies section sub-routes as detail', () => {
        expect(classifyRoute('/search/results')).toBe('detail');
        expect(classifyRoute('/settings/appearance')).toBe('detail');
        expect(classifyRoute('/lists/create')).toBe('detail');
        expect(classifyRoute('/messages/convo123')).toBe('detail');
    });

    it('classifies profiles as detail', () => {
        expect(classifyRoute('/@handle')).toBe('detail');
        expect(classifyRoute('/profile/did:plc:xyz')).toBe('detail');
    });

    it('classifies posts as detail', () => {
        expect(classifyRoute('/post/abc123')).toBe('detail');
        expect(classifyRoute('/@handle/post/rkey')).toBe('detail');
    });

    it('classifies routes with groups correctly', () => {
        expect(classifyRoute('/(main)/(tabs)/search')).toBe('section');
        expect(classifyRoute('/(main)/(tabs)/@handle')).toBe('detail');
    });
  });
});
