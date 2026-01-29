import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/core/state/session';
import { upsertProfileCache } from '@/core/state/profileCache';

export const useListMembers = (listUri: string) => {
    const { agent, session } = useSession();
    const queryClient = useQueryClient();

    const { data: listDetails, isLoading, error, refetch } = useQuery({
        queryKey: ['list', listUri],
        queryFn: async () => {
            if (!agent || !listUri) return null;
            const response = await agent.app.bsky.graph.getList({
                list: listUri,
                limit: 100,
            });
            const data = response.data;
            if (data?.list?.creator) {
                upsertProfileCache(data.list.creator);
            }
            data?.items?.forEach((item: any) => {
                if (item?.subject) {
                    upsertProfileCache(item.subject);
                }
            });
            return data;
        },
        enabled: !!agent && !!listUri,
    });

    const addMember = useMutation({
        mutationFn: async (did: string) => {
            if (!agent || !session) throw new Error('Not logged in');

            const record = {
                $type: 'app.bsky.graph.listitem',
                subject: did,
                list: listUri,
                createdAt: new Date().toISOString(),
            };

            await agent.api.com.atproto.repo.createRecord({
                repo: session.did,
                collection: 'app.bsky.graph.listitem',
                record,
            });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['list', listUri] });
        },
    });

    const removeMember = useMutation({
        mutationFn: async (memberUri: string) => {
            // memberUri here refers to the record URI of the listitem, NOT the user's DID
            // We need to find the listitem record URI for a specific user if we passed DID, 
            // but usually the UI will have the listitem URI if we are viewing the list.
            // If we are 'removing' from a profile card, we might need to search for the record first.

            if (!agent || !session) throw new Error('Not logged in');

            const rkey = memberUri.split('/').pop();
            if (!rkey) throw new Error('Invalid URI');

            await agent.api.com.atproto.repo.deleteRecord({
                repo: session.did,
                collection: 'app.bsky.graph.listitem',
                rkey,
            });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['list', listUri] });
        },
    });

    return {
        list: listDetails?.list,
        items: listDetails?.items,
        cursor: listDetails?.cursor,
        isLoading,
        error,
        refetch,
        addMember,
        removeMember,
    };
};
