/**
 * Starter Packs — resolve o coldstart de GRAFO.
 * Conteúdo existe no ATProto desde o dia 1, mas usuário novo segue 0 = inbox vazio.
 * Estes packs curados dão inbox útil em 1 tap.
 * Handles (não DIDs) para resiliência — resolve via resolveHandle no login/follow.
 */
export type StarterPack = {
  id: string;
  titleKey: string; // i18n key
  descriptionKey: string;
  handles: string[];
};

export const STARTER_PACKS: StarterPack[] = [
  {
    id: 'tech',
    titleKey: 'starter.techTitle',
    descriptionKey: 'starter.techDesc',
    handles: [
      'bsky.app',
      'jay.bsky.team',
      'pfrazee.com',
      'dholms.xyz',
      'techcrunch.com',
      'theverge.com',
      'wired.com',
    ],
  },
  {
    id: 'news',
    titleKey: 'starter.newsTitle',
    descriptionKey: 'starter.newsDesc',
    handles: ['nytimes.com', 'washingtonpost.com', 'bbcnews.com', 'nature.com'],
  },
  {
    id: 'art',
    titleKey: 'starter.artTitle',
    descriptionKey: 'starter.artDesc',
    handles: ['moma.org', 'tate.org.uk', 'artnet.com'],
  },
  {
    id: 'science',
    titleKey: 'starter.scienceTitle',
    descriptionKey: 'starter.scienceDesc',
    handles: ['nature.com', 'science.org', 'nasa.gov'],
  },
  {
    id: 'brasil',
    titleKey: 'starter.brasilTitle',
    descriptionKey: 'starter.brasilDesc',
    handles: ['g1.globo.com', 'folha.com', 'nexojornal.com.br'],
  },
];

export const DEFAULT_PACK_IDS = ['tech', 'news'];
