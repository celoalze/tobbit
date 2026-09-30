/**
 * Garante que adicionar uma seção ao app continua sendo 1 entrada no registry.
 * Mocks das telas: o registry só é testado como dados/matcher (telas puxam
 * react-native/atproto, que não rodam nesse ambiente).
 */
jest.mock('@/features/inbox/screens/InboxScreen', () => ({ InboxScreen: () => null }));
jest.mock('@/features/search', () => ({ SearchScreen: () => null }));
jest.mock('@/features/notifications', () => ({ NotificationsScreen: () => null }));
jest.mock('@/features/more/screens/MoreScreen', () => ({ MoreScreen: () => null }));
jest.mock('@/features/bookmarks/screens/BookmarksScreen', () => ({ BookmarksScreen: () => null }));
jest.mock('@/features/lists/screens/ListsScreen', () => ({ ListsScreen: () => null }));
jest.mock('@/features/settings/screens/SettingsScreen', () => ({ SettingsScreen: () => null }));
jest.mock('@/features/messages/screens/MessagesScreen', () => ({ MessagesScreen: () => null }));
jest.mock('@/features/liked', () => ({ LikedScreen: () => null }));

import { SECTION_REGISTRY, TAB_SECTIONS, matchSection, normalizeAppPath } from './sections';

describe('sections registry', () => {
  it('todas as sections têm Component e placeholder', () => {
    for (const def of Object.values(SECTION_REGISTRY)) {
      expect(def.Component).toBeDefined();
      expect(def.placeholder.icon).toBeTruthy();
      expect(def.placeholder.titleFallback).toBeTruthy();
      expect(def.placeholder.descFallback).toBeTruthy();
    }
  });

  it('rotas e aliases são únicos entre sections', () => {
    const seen = new Map<string, string>();
    for (const def of Object.values(SECTION_REGISTRY)) {
      const own = new Set([def.route, ...def.aliases]);
      for (const p of own) {
        // '/' é alias do inbox e prefixo de tudo — só a rota exata conta
        if (p === '/') continue;
        expect(seen.has(p)).toBe(false);
        seen.set(p, def.key);
      }
    }
  });

  it('tabs têm 5 sections em ordem (inbox primeiro)', () => {
    expect(TAB_SECTIONS.map((s) => s.key)).toEqual([
      'inbox',
      'search',
      'messages',
      'notifications',
      'you',
    ]);
  });

  it('matchSection resolve aliases aninhados pelo prefixo mais longo', () => {
    expect(matchSection('/')).toBe('inbox');
    expect(matchSection('/inbox')).toBe('inbox');
    expect(matchSection('/(main)/(tabs)/inbox')).toBe('inbox');
    expect(matchSection('/messages/abc')).toBe('messages');
    expect(matchSection('/you/bookmarks')).toBe('bookmarks');
    expect(matchSection('/more/lists/x')).toBe('lists');
    expect(matchSection('/you')).toBe('you');
    expect(matchSection('/@handle')).toBe(null);
    expect(matchSection('/profile/did:plc:x')).toBe(null);
    expect(matchSection('/post/abc')).toBe(null);
    expect(matchSection('/settings/appearance')).toBe('settings');
  });

  it('normalizeAppPath remove grupos do expo-router', () => {
    expect(normalizeAppPath('/(main)/(tabs)/search')).toBe('/search');
  });
});
