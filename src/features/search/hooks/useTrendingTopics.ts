import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/core/state/session';

export interface TrendingTopic {
    topic: string;
    displayName?: string;
    description?: string;
    link: string;
    // Extended fields from getTrends
    postCount?: number;
    category?: string;
    status?: string; // e.g., "hot"
    startedAt?: string;
    actors?: {
        avatar?: string;
        handle?: string;
        displayName?: string;
    }[];
}

interface TrendingTopicsResponse {
    topics: TrendingTopic[];
    suggested: TrendingTopic[];
}

export function useTrendingTopics(limit = 10) {
    const { api } = useSession();
    // Prioritize authenticated agent, fallback to publicAgent
    const client = api;

    return useQuery<TrendingTopicsResponse>({
        queryKey: ['trending-topics', limit],
        queryFn: async () => {
            if (!client) {
                return { topics: [], suggested: [] };
            }

            try {
                // Use getTrends which provides postCount, category, and status
                const response = await client.app.bsky.unspecced.getTrends({
                    limit: limit,
                });

                console.log('getTrends response:', response.data);

                // Map trends to our topic format
                const topics = (response.data.trends ?? []).map(trend => ({
                    topic: trend.topic,
                    displayName: trend.displayName,
                    link: trend.link,
                    postCount: trend.postCount,
                    category: trend.category,
                    status: trend.status,
                    startedAt: trend.startedAt,
                    actors: trend.actors,
                }));

                console.log('Mapped topics:', topics);

                return {
                    topics,
                    suggested: [],
                };
            } catch (e) {
                console.error('Failed to fetch trends, falling back to getTrendingTopics', e);

                // Fallback to basic getTrendingTopics if getTrends fails
                try {
                    const fallback = await client.app.bsky.unspecced.getTrendingTopics({
                        limit: limit,
                    });
                    return {
                        topics: fallback.data.topics ?? [],
                        suggested: fallback.data.suggested ?? [],
                    };
                } catch (fallbackError) {
                    console.error('Fallback also failed', fallbackError);
                    return { topics: [], suggested: [] };
                }
            }
        },
        enabled: !!client,
        staleTime: 1000 * 60 * 3, // 3 minutes
        refetchOnWindowFocus: true,
    });
}
