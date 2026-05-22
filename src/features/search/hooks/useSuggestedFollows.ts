import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/core/state/session';
import { AppBskyActorDefs } from '@atproto/api';
import { upsertProfileCache } from '@/core/state/profileCache';

export function useSuggestedFollows(limit = 5) {
    const { agent, api, session } = useSession();

    return useQuery({
        queryKey: ['suggested-follows', limit, !!session],
        queryFn: async () => {
            const cacheProfiles = (profiles: (AppBskyActorDefs.ProfileView | AppBskyActorDefs.ProfileViewDetailed)[]) => {
                profiles.forEach((profile) => upsertProfileCache(profile as any));
                return profiles as AppBskyActorDefs.ProfileView[];
            };
            // If no session, go straight to generic suggestions
            if (!session) {
                if (!api) return [];
                try {
                    const res = await api.app.bsky.actor.getSuggestions({
                        limit: 30,
                    });
                    const candidates = res.data.actors;
                    // Enrich and return... (shared logic below)
                    try {
                        const dids = candidates.map(p => p.did);
                        const { data: { profiles } } = await api.app.bsky.actor.getProfiles({ actors: dids });
                        return cacheProfiles(profiles.slice(0, limit));
                    } catch (e) {
                        console.error('Failed to enrich profiles', e);
                        return cacheProfiles(candidates.slice(0, limit));
                    }
                } catch (e) {
                    console.warn('Failed to fetch public suggestions', e);
                    return [];
                }
            }

            let candidates: AppBskyActorDefs.ProfileView[] = [];

            try {
                // Try to get graph-based suggestions first (people similar to you/your network)
                const res = await agent.app.bsky.graph.getSuggestedFollowsByActor({
                    actor: session.did,
                });
                candidates = res.data.suggestions;
            } catch (e) {
                console.warn('Failed to fetch suggested follows, falling back to actor suggestions', e);

                // Fallback to generic suggestions if graph fail
                try {
                    const res = await agent.app.bsky.actor.getSuggestions({
                        limit: 30,
                    });
                    candidates = res.data.actors;
                } catch (fallbackError) {
                    console.error('Fallback failed', fallbackError);
                    return [];
                }
            }

            // Filter out profiles already being followed or self and slice
            const filtered = candidates.filter(profile =>
                profile.did !== session.did &&
                !profile.viewer?.following
            ).slice(0, limit);

            if (filtered.length === 0) return [];

            // Enrich with details (specifically for followersCount)
            try {
                const dids = filtered.map(p => p.did);
                const { data: { profiles } } = await agent.app.bsky.actor.getProfiles({ actors: dids });
                return cacheProfiles(profiles);
            } catch (e) {
                console.error('Failed to enrich profiles', e);
                return cacheProfiles(filtered);
            }
        },
        enabled: !!session,
        staleTime: 1000 * 60 * 5, // 5 minutes
    });
}
