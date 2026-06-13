import { useInfiniteQuery, useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { useSession } from '@/core/state/session';
import { chatApi } from '../api/chatApi';
import { useRouter } from 'expo-router';

export function useConversationsList(limit = 20) {
    const { agent } = useSession();

    return useInfiniteQuery({
        queryKey: ['messages', 'conversations'],
        queryFn: async ({ pageParam }) => {
            if (!agent) {
                throw new Error('Not authenticated');
            }
            return chatApi.listConvos(agent, {
                limit,
                cursor: pageParam as string | undefined,
            });
        },
        initialPageParam: undefined as string | undefined,
        getNextPageParam: (lastPage) => lastPage.cursor || undefined,
        enabled: !!agent,
    });
}

export function useMarkConvoRead() {
    const { agent } = useSession();
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ convoId, messageId }: { convoId: string; messageId?: string }) => {
            if (!agent) {
                throw new Error('Not authenticated');
            }
            return chatApi.updateRead(agent, { convoId, messageId });
        },
        onSuccess: (data, variables) => {
            // Invalidate conversations list to update unread counts
            queryClient.invalidateQueries({ queryKey: ['messages', 'conversations'] });
            queryClient.invalidateQueries({ queryKey: ['messages', 'convo', variables.convoId] });
            queryClient.invalidateQueries({ queryKey: ['messages', 'unread-counts'] });
        },
    });
}

export function useCreateConvo() {
    const { agent, session } = useSession();
    const queryClient = useQueryClient();
    const router = useRouter();

    return useMutation({
        mutationFn: async ({ otherUserDid }: { otherUserDid: string }) => {
            if (!agent || !session?.did) {
                throw new Error('Not authenticated');
            }
            return chatApi.getConvoForMembers(agent, {
                members: [session.did, otherUserDid],
            });
        },
        onSuccess: (convo) => {
            // Invalidate list so it shows up
            queryClient.invalidateQueries({ queryKey: ['messages', 'conversations'] });
            queryClient.invalidateQueries({ queryKey: ['messages', 'unread-counts'] });
            // Redirect to the newly created / existing convo screen
            router.push(`/messages/${convo.convo.id}` as any);
        },
    });
}

export function useConvoRequestsList(limit = 20) {
    const { agent } = useSession();

    return useInfiniteQuery({
        queryKey: ['messages', 'requests'],
        queryFn: async ({ pageParam }) => {
            if (!agent) {
                throw new Error('Not authenticated');
            }
            return chatApi.listConvoRequests(agent, {
                limit,
                cursor: pageParam as string | undefined,
            });
        },
        initialPageParam: undefined as string | undefined,
        getNextPageParam: (lastPage) => lastPage.cursor || undefined,
        enabled: !!agent,
    });
}

export function useUnreadCountsQuery() {
    const { agent } = useSession();

    return useQuery({
        queryKey: ['messages', 'unread-counts'],
        queryFn: async () => {
            if (!agent) {
                throw new Error('Not authenticated');
            }
            return chatApi.getUnreadCounts(agent);
        },
        enabled: !!agent,
        refetchInterval: 15000, // Refetch every 15s to keep notifications/tabs updated
    });
}

export function useAcceptConvoMutation() {
    const { agent } = useSession();
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ convoId }: { convoId: string }) => {
            if (!agent) {
                throw new Error('Not authenticated');
            }
            return chatApi.acceptConvo(agent, { convoId });
        },
        onSuccess: (data, variables) => {
            queryClient.invalidateQueries({ queryKey: ['messages', 'conversations'] });
            queryClient.invalidateQueries({ queryKey: ['messages', 'requests'] });
            queryClient.invalidateQueries({ queryKey: ['messages', 'convo', variables.convoId] });
            queryClient.invalidateQueries({ queryKey: ['messages', 'unread-counts'] });
        },
    });
}

export function useLeaveConvoMutation() {
    const { agent } = useSession();
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ convoId }: { convoId: string }) => {
            if (!agent) {
                throw new Error('Not authenticated');
            }
            return chatApi.leaveConvo(agent, { convoId });
        },
        onSuccess: (data, variables) => {
            queryClient.invalidateQueries({ queryKey: ['messages', 'conversations'] });
            queryClient.invalidateQueries({ queryKey: ['messages', 'requests'] });
            queryClient.invalidateQueries({ queryKey: ['messages', 'convo', variables.convoId] });
            queryClient.invalidateQueries({ queryKey: ['messages', 'unread-counts'] });
        },
    });
}

export function useCreateGroupChat() {
    const { agent } = useSession();
    const queryClient = useQueryClient();
    const router = useRouter();

    return useMutation({
        mutationFn: async ({ name, members }: { name: string; members: string[] }) => {
            if (!agent) {
                throw new Error('Not authenticated');
            }
            return chatApi.createGroup(agent, { name, members });
        },
        onSuccess: (convo) => {
            queryClient.invalidateQueries({ queryKey: ['messages', 'conversations'] });
            queryClient.invalidateQueries({ queryKey: ['messages', 'unread-counts'] });
            router.push(`/messages/${convo.convo.id}` as any);
        },
    });
}
