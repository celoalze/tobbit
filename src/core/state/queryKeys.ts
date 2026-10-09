/**
 * Centralized React Query keys — RSS Social model.
 * Evita invalidação ampla ['feed'] e chaves instáveis com session.did mutável.
 */
export const queryKeys = {
  // Canal = perfil: head (último post) por DID
  channelHead: (did: string, ownerDid?: string) => ['channel', 'head', ownerDid ?? 'anon', did] as const,
  channelHeads: (ownerDid?: string) => ['channel', 'heads', ownerDid ?? 'anon'] as const,
  follows: (did?: string) => ['graph', 'follows', did ?? 'anon'] as const,
  // Feeds legados (timeline scan fallback, author detail, etc)
  feedTimeline: (ownerDid?: string) => ['feed', 'timeline', ownerDid ?? 'anon'] as const,
  feedAuthor: (actor: string) => ['feed', 'author', actor] as const,
  profile: (actor: string) => ['profile', actor] as const,
  readState: () => ['tobbit', 'readState'] as const,
} as const;
