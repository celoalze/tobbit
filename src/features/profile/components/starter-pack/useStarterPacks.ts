import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AppBskyGraphDefs, AppBskyGraphGetStarterPacksWithMembership } from '@atproto/api';
import { useSession } from '@/core/state/session';

export const useActorStarterPacks = (actor?: string) => {
    const { api } = useSession();

    const query = useInfiniteQuery<{ starterPacks: AppBskyGraphDefs.StarterPackViewBasic[]; cursor?: string }>(
        {
            queryKey: ['starter-packs', actor],
            enabled: !!api && !!actor,
            queryFn: async ({ pageParam }) => {
                if (!api || !actor) return { starterPacks: [], cursor: undefined };
                const res = await api.app.bsky.graph.getActorStarterPacks({
                    actor,
                    limit: 50,
                    cursor: pageParam as string | undefined,
                });
                return { starterPacks: res.data.starterPacks, cursor: res.data.cursor };
            },
            initialPageParam: undefined,
            getNextPageParam: (lastPage) => lastPage.cursor,
        }
    );

    const starterPacks = query.data?.pages.flatMap((page) => page.starterPacks) ?? [];

    return {
        starterPacks,
        isLoading: query.isLoading,
        isFetching: query.isFetching,
        isFetchingNextPage: query.isFetchingNextPage,
        hasNextPage: query.hasNextPage,
        fetchNextPage: query.fetchNextPage,
        refetch: query.refetch,
    };
};

export const useStarterPack = (starterPackUri?: string) => {
    const { api } = useSession();

    return useQuery({
        queryKey: ['starter-pack', starterPackUri],
        enabled: !!api && !!starterPackUri,
        queryFn: async () => {
            if (!api || !starterPackUri) return null;
            const res = await api.app.bsky.graph.getStarterPack({
                starterPack: starterPackUri,
            });
            return res.data.starterPack;
        },
    });
};

export const useStarterPacksWithMembership = (targetDid?: string) => {
    const { agent } = useSession();

    const query = useInfiniteQuery<{ items: AppBskyGraphGetStarterPacksWithMembership.StarterPackWithMembership[]; cursor?: string }>(
        {
            queryKey: ['starter-packs-with-membership', targetDid],
            enabled: !!agent && !!targetDid,
            queryFn: async ({ pageParam }) => {
                if (!agent || !targetDid) return { items: [], cursor: undefined };
                const res = await agent.app.bsky.graph.getStarterPacksWithMembership({
                    actor: targetDid,
                    limit: 50,
                    cursor: pageParam as string | undefined,
                });
                return { items: res.data.starterPacksWithMembership, cursor: res.data.cursor };
            },
            initialPageParam: undefined,
            getNextPageParam: (lastPage) => lastPage.cursor,
        }
    );

    const items = query.data?.pages.flatMap((page) => page.items) ?? [];

    return {
        items,
        isLoading: query.isLoading,
        isFetching: query.isFetching,
        isFetchingNextPage: query.isFetchingNextPage,
        hasNextPage: query.hasNextPage,
        fetchNextPage: query.fetchNextPage,
        refetch: query.refetch,
    };
};

export interface CreateStarterPackInput {
    name: string;
    description?: string;
    feeds?: string[];
}

export interface UpdateStarterPackInput {
    uri: string;
    name: string;
    description?: string;
    feeds?: string[];
}

export interface DeleteStarterPackInput {
    uri: string;
    listUri?: string;
}

export const useStarterPackMutations = () => {
    const { agent, session } = useSession();
    const queryClient = useQueryClient();

    const createStarterPack = useMutation({
        mutationFn: async ({ name, description, feeds }: CreateStarterPackInput) => {
            if (!agent || !session) throw new Error('Not logged in');

            const listRecord = {
                $type: 'app.bsky.graph.list',
                name,
                description,
                purpose: 'app.bsky.graph.defs#referencelist',
                createdAt: new Date().toISOString(),
            };

            const listRes = await agent.api.com.atproto.repo.createRecord({
                repo: session.did,
                collection: 'app.bsky.graph.list',
                record: listRecord,
            });

            const starterPackRecord = {
                $type: 'app.bsky.graph.starterpack',
                name,
                description,
                list: listRes.data.uri,
                feeds: feeds?.map((uri) => ({ uri })) ?? [],
                createdAt: new Date().toISOString(),
            };

            const starterPackRes = await agent.api.com.atproto.repo.createRecord({
                repo: session.did,
                collection: 'app.bsky.graph.starterpack',
                record: starterPackRecord,
            });

            return {
                uri: starterPackRes.data.uri,
                listUri: listRes.data.uri,
            };
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['starter-pack'] });
            queryClient.invalidateQueries({
                predicate: (query) => Array.isArray(query.queryKey) && query.queryKey[0] === 'starter-packs',
            });
        },
    });

    const updateStarterPack = useMutation({
        mutationFn: async ({ uri, name, description, feeds }: UpdateStarterPackInput) => {
            if (!agent || !session) throw new Error('Not logged in');

            const rkey = uri.split('/').pop();
            if (!rkey) throw new Error('Invalid starter pack URI');

            const record = {
                $type: 'app.bsky.graph.starterpack',
                name,
                description,
                list: '',
                feeds: feeds?.map((feedUri) => ({ uri: feedUri })) ?? [],
                createdAt: new Date().toISOString(),
            };

            const existing = await agent.api.com.atproto.repo.getRecord({
                repo: session.did,
                collection: 'app.bsky.graph.starterpack',
                rkey,
            });

            const existingValue = existing.data.value as any;

            const updated = {
                ...record,
                list: existingValue.list,
                createdAt: existingValue.createdAt ?? record.createdAt,
            };

            await agent.api.com.atproto.repo.putRecord({
                repo: session.did,
                collection: 'app.bsky.graph.starterpack',
                rkey,
                record: updated,
            });

            return { uri };
        },
        onSuccess: (_, vars) => {
            queryClient.invalidateQueries({ queryKey: ['starter-pack', vars.uri] });
            queryClient.invalidateQueries({
                predicate: (query) => Array.isArray(query.queryKey) && query.queryKey[0] === 'starter-packs',
            });
        },
    });

    const deleteStarterPack = useMutation({
        mutationFn: async ({ uri, listUri }: DeleteStarterPackInput) => {
            if (!agent || !session) throw new Error('Not logged in');

            const rkey = uri.split('/').pop();
            if (!rkey) throw new Error('Invalid starter pack URI');

            await agent.api.com.atproto.repo.deleteRecord({
                repo: session.did,
                collection: 'app.bsky.graph.starterpack',
                rkey,
            });

            if (listUri) {
                const listRkey = listUri.split('/').pop();
                if (listRkey) {
                    await agent.api.com.atproto.repo.deleteRecord({
                        repo: session.did,
                        collection: 'app.bsky.graph.list',
                        rkey: listRkey,
                    });
                }
            }
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['starter-pack'] });
            queryClient.invalidateQueries({
                predicate: (query) => Array.isArray(query.queryKey) && query.queryKey[0] === 'starter-packs',
            });
        },
    });

    return {
        createStarterPack,
        updateStarterPack,
        deleteStarterPack,
    };
};
