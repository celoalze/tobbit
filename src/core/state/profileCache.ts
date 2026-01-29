import { AppBskyActorDefs } from '@atproto/api';
import { queryClient } from './queryClient';

type ProfileLike =
  | AppBskyActorDefs.ProfileView
  | AppBskyActorDefs.ProfileViewDetailed
  | AppBskyActorDefs.ProfileViewBasic
  | null
  | undefined;

const mergeProfile = (existing: any, incoming: any) => {
  if (!existing) return incoming;
  const next = { ...existing, ...incoming };

  const preserveIfMissing = (key: string) => {
    if (incoming?.[key] === undefined && existing?.[key] !== undefined) {
      next[key] = existing[key];
    }
  };

  preserveIfMissing('followersCount');
  preserveIfMissing('followsCount');
  preserveIfMissing('postsCount');
  preserveIfMissing('viewer');

  return next;
};

export const upsertProfileCache = (profile: ProfileLike) => {
  if (!profile) return;
  if (profile.handle) {
    queryClient.setQueryData(['profile', profile.handle], (existing: any) =>
      mergeProfile(existing, profile),
    );
  }
  if (profile.did) {
    queryClient.setQueryData(['profile', profile.did], (existing: any) =>
      mergeProfile(existing, profile),
    );
  }
};
