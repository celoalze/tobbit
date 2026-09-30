import type { ComponentType } from 'react';

import { InboxScreen } from '@/features/inbox/screens/InboxScreen';
import { SearchScreen } from '@/features/search';
import { NotificationsScreen } from '@/features/notifications';
import { MoreScreen as YouScreen } from '@/features/more/screens/MoreScreen';
import { BookmarksScreen } from '@/features/bookmarks/screens/BookmarksScreen';
import { ListsScreen } from '@/features/lists/screens/ListsScreen';
import { SettingsScreen } from '@/features/settings/screens/SettingsScreen';
import { MessagesScreen } from '@/features/messages/screens/MessagesScreen';
import { LikedScreen } from '@/features/liked';

/**
 * Registro central de sections — fonte única para nova telas de seção.
 *
 * Para adicionar uma nova seção ao app (ex: "Canais", "Explorar"):
 * 1. Crie a feature em src/features/[nome]
 * 2. Adicione UMA entrada aqui (key, route, aliases, icons, placeholder, Component)
 * 3. Pronto: SectionPane (coluna 1 desktop), PagePane (placeholder), LayoutContext
 *    (detecção por URL), Navbar (tabs) e MobileLayout passam a conhecer a seção.
 *
 * NÃO espalhe switch/if por SectionPane, PagePane, LayoutContext, Navbar —
 * foi assim que o layout virou 7 lugares para atualizar por tela nova.
 */
export type SectionType =
  | 'inbox'
  | 'search'
  | 'messages'
  | 'notifications'
  | 'bookmarks'
  | 'lists'
  | 'settings'
  | 'you'
  | 'liked';

export interface SectionPlaceholder {
  icon: string;
  titleKey: string;
  titleFallback: string;
  descKey?: string;
  descFallback: string;
}

export interface SectionDef {
  key: SectionType;
  /** Rota canônica (usada na navbar, tabs e histórico inicial). */
  route: string;
  /** Prefixos de URL que pertencem à seção (ordem irrelevante — match usa o mais longo). */
  aliases: string[];
  titleKey: string;
  filledIcon?: string;
  outlineIcon?: string;
  /** Aparece nas tabs mobile + sidebar desktop. */
  showInTabs: boolean;
  Component: ComponentType<any>;
  placeholder: SectionPlaceholder;
}

export const SECTION_REGISTRY: Record<SectionType, SectionDef> = {
  inbox: {
    key: 'inbox',
    route: '/inbox',
    aliases: ['/', '/inbox'],
    titleKey: 'navigation.inbox',
    filledIcon: 'mail-inbox-filled',
    outlineIcon: 'mail-inbox',
    showInTabs: true,
    Component: InboxScreen,
    placeholder: {
      icon: 'mail-inbox',
      titleKey: 'navigation.welcomeApp',
      titleFallback: 'Tobbit',
      descKey: 'navigation.selectConversation',
      descFallback: 'Selecione uma conversa ou feed na barra lateral.',
    },
  },
  search: {
    key: 'search',
    route: '/search',
    aliases: ['/search'],
    titleKey: 'navigation.search',
    filledIcon: 'search-filled',
    outlineIcon: 'search',
    showInTabs: true,
    Component: SearchScreen,
    placeholder: {
      icon: 'search',
      titleKey: 'navigation.search',
      titleFallback: 'Buscar',
      descFallback: 'Busque por perfis, posts e assuntos em toda a rede.',
    },
  },
  messages: {
    key: 'messages',
    route: '/messages',
    aliases: ['/messages'],
    titleKey: 'navigation.messages',
    filledIcon: 'send-filled',
    outlineIcon: 'send',
    showInTabs: true,
    Component: MessagesScreen,
    placeholder: {
      icon: 'mail-inbox',
      titleKey: 'navigation.messages',
      titleFallback: 'Mensagens',
      descKey: 'navigation.selectConversation',
      descFallback: 'Selecione uma conversa para começar a conversar.',
    },
  },
  notifications: {
    key: 'notifications',
    route: '/notifications',
    aliases: ['/notifications'],
    titleKey: 'navigation.notifications',
    filledIcon: 'alert-filled',
    outlineIcon: 'alert',
    showInTabs: true,
    Component: NotificationsScreen,
    placeholder: {
      icon: 'alert',
      titleKey: 'navigation.notifications',
      titleFallback: 'Notificações',
      descFallback: 'Acompanhe respostas, curtidas, reposts e novas interações.',
    },
  },
  you: {
    key: 'you',
    route: '/you',
    aliases: ['/you', '/more'],
    titleKey: 'navigation.profile',
    filledIcon: 'account-filled',
    outlineIcon: 'account',
    showInTabs: true,
    Component: YouScreen,
    placeholder: {
      icon: 'account',
      titleKey: 'navigation.profile',
      titleFallback: 'Seu Perfil',
      descFallback: 'Selecione opções de perfil ou visualize suas postagens.',
    },
  },
  bookmarks: {
    key: 'bookmarks',
    route: '/bookmarks',
    aliases: ['/bookmarks', '/you/bookmarks', '/more/bookmarks'],
    titleKey: 'navigation.bookmarks',
    showInTabs: false,
    Component: BookmarksScreen,
    placeholder: {
      icon: 'bookmark',
      titleKey: 'navigation.bookmarks',
      titleFallback: 'Itens salvos',
      descFallback: 'Visualize seus posts e canais favoritados.',
    },
  },
  lists: {
    key: 'lists',
    route: '/lists',
    aliases: ['/lists', '/you/lists', '/more/lists'],
    titleKey: 'navigation.lists',
    showInTabs: false,
    Component: ListsScreen,
    placeholder: {
      icon: 'list',
      titleKey: 'navigation.lists',
      titleFallback: 'Listas',
      descFallback: 'Gerencie e veja seus feeds e listas de contas personalizadas.',
    },
  },
  settings: {
    key: 'settings',
    route: '/settings',
    aliases: ['/settings'],
    titleKey: 'navigation.settings',
    showInTabs: false,
    Component: SettingsScreen,
    placeholder: {
      icon: 'settings',
      titleKey: 'navigation.settings',
      titleFallback: 'Configurações',
      descFallback: 'Ajuste a aparência do aplicativo, conta e preferências.',
    },
  },
  liked: {
    key: 'liked',
    route: '/liked',
    aliases: ['/liked'],
    titleKey: 'navigation.liked',
    showInTabs: false,
    Component: LikedScreen,
    placeholder: {
      icon: 'heart',
      titleKey: 'navigation.liked',
      titleFallback: 'Curtidos',
      descFallback: 'Selecione uma postagem para visualizar detalhes.',
    },
  },
};

/** Sections das tabs (mobile bottom + desktop sidebar), em ordem. */
export const TAB_SECTIONS: SectionDef[] = (Object.values(SECTION_REGISTRY) as SectionDef[]).filter(
  (s) => s.showInTabs,
);

const STRIP_GROUPS = /\/\([^/]+\)/g;

/** Normaliza pathname removendo grupos do expo-router: /(tabs)/inbox → /inbox */
export function normalizeAppPath(pathname: string): string {
  return pathname.replace(STRIP_GROUPS, '') || '/';
}

/**
 * Detecta a seção por prefixo mais longo (aliases + route).
 * Substitui o if/else espalhado — nova seção com aliases é detectada sozinha.
 */
export function matchSection(pathname: string): SectionType | null {
  const path = normalizeAppPath(pathname);
  let best: SectionType | null = null;
  let bestLen = -1;
  for (const def of Object.values(SECTION_REGISTRY) as SectionDef[]) {
    const candidates = [def.route, ...def.aliases];
    for (const prefix of candidates) {
      if (prefix === '/' ? path === '/' : path === prefix || path.startsWith(`${prefix}/`)) {
        if (prefix.length > bestLen) {
          best = def.key;
          bestLen = prefix.length;
        }
      }
    }
  }
  return best;
}
