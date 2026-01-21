import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/core/state/session';
import { AppBskyGraphList, AppBskyGraphDefs } from '@atproto/api';

export const TOOLS_LIST_PURPOSE = 'app.bsky.graph.defs#modlist';
export const CURATE_LIST_PURPOSE = 'app.bsky.graph.defs#curatelist';

export interface CreateListParams {
    name: string;
    description?: string;
    avatar?: string | null; // uri or blob handling might be needed
    purpose?: string;
}

export interface EditListParams {
    uri: string;
    cid: string;
    name: string;
    description?: string;
    avatar?: string | null;
    purpose?: string;
}

export const useLists = (actor?: string) => {
    const { agent, session } = useSession();
    const queryClient = useQueryClient();
    const actorDid = actor || session?.did;

    const { data: lists, isLoading, error, refetch } = useQuery({
        queryKey: ['lists', actorDid],
        queryFn: async () => {
            if (!agent || !actorDid) return [];
            const response = await agent.app.bsky.graph.getLists({
                actor: actorDid,
                limit: 100, // Reasonable limit for now
            });
            return response.data.lists;
        },
        enabled: !!agent && !!actorDid,
    });

    const createList = useMutation({
        mutationFn: async (params: CreateListParams) => {
            if (!agent || !session) throw new Error('Not logged in');

            let avatarBlob;
            if (params.avatar && !params.avatar.startsWith('http')) {
                // Must be a local URI, upload it
                const response = await fetch(params.avatar);
                const blob = await response.blob();
                const uploadRes = await agent.uploadBlob(blob, { encoding: 'image/jpeg' });
                avatarBlob = uploadRes.data.blob;
            }

            const record = {
                $type: 'app.bsky.graph.list',
                name: params.name,
                description: params.description,
                purpose: params.purpose || CURATE_LIST_PURPOSE,
                createdAt: new Date().toISOString(),
                avatar: avatarBlob,
            };

            const response = await agent.api.com.atproto.repo.createRecord({
                repo: session.did,
                collection: 'app.bsky.graph.list',
                record,
            });

            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['lists', actorDid] });
        },
    });

    const deleteList = useMutation({
        mutationFn: async (uri: string) => {
            if (!agent || !session) throw new Error('Not logged in');

            // Parse rkey from uri
            const rkey = uri.split('/').pop();
            if (!rkey) throw new Error('Invalid URI');

            await agent.api.com.atproto.repo.deleteRecord({
                repo: session.did,
                collection: 'app.bsky.graph.list',
                rkey,
            });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['lists', actorDid] });
        },
    });

    // Simplified edit - mostly for metadata
    // Complex avatar handling usually done in the specific form component
    const editList = useMutation({
        mutationFn: async (params: EditListParams) => {
            if (!agent || !session) throw new Error('Not logged in');

            const rkey = params.uri.split('/').pop();
            if (!rkey) throw new Error('Invalid URI');

            const record = {
                $type: 'app.bsky.graph.list',
                name: params.name,
                description: params.description,
                purpose: params.purpose || CURATE_LIST_PURPOSE,
                createdAt: new Date().toISOString(), // Or keep original if fetched
                avatar: params.avatar,
            };

            await agent.api.com.atproto.repo.putRecord({
                repo: session.did,
                collection: 'app.bsky.graph.list',
                rkey,
                record,
                // swapCid: params.cid, // Optional: optimistic concurrency control
            });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['lists', actorDid] });
            // Invalidate specific list details if cached elsewhere
        }
    });

    return {
        lists,
        isLoading,
        error,
        refetch,
        createList,
        deleteList,
        editList
    };
};
