import { useInfiniteQuery, useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { useSession } from '@/core/state/session';
import { chatApi } from '../api/chatApi';
import { useRouter } from 'expo-router';

export function useConversationsList(limit = 20, opts?: { enabled?: boolean }) {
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
        enabled: !!agent && (opts?.enabled ?? true),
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

export function useConvoRequestsList(limit = 20, opts?: { enabled?: boolean }) {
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
        enabled: !!agent && (opts?.enabled ?? true),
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
            queryClient.invalidateQueries({ queryKey: ['messages', 'convo-details', variables.convoId] });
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

export function useMuteConvoMutation() {
    const { agent } = useSession();
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ convoId, mute }: { convoId: string; mute: boolean }) => {
            if (!agent) throw new Error('Not authenticated');
            if (mute) {
                return chatApi.muteConvo(agent, { convoId });
            } else {
                return chatApi.unmuteConvo(agent, { convoId });
            }
        },
        onSuccess: (data, variables) => {
            queryClient.invalidateQueries({ queryKey: ['messages', 'conversations'] });
            queryClient.invalidateQueries({ queryKey: ['messages', 'convo', variables.convoId] });
            queryClient.invalidateQueries({ queryKey: ['messages', 'convo-details', variables.convoId] });
        },
    });
}

export function useLockConvoMutation() {
    const { agent } = useSession();
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ convoId, lock }: { convoId: string; lock: boolean }) => {
            if (!agent) throw new Error('Not authenticated');
            if (lock) {
                return chatApi.lockConvo(agent, { convoId });
            } else {
                return chatApi.unlockConvo(agent, { convoId });
            }
        },
        onSuccess: (data, variables) => {
            queryClient.invalidateQueries({ queryKey: ['messages', 'conversations'] });
            queryClient.invalidateQueries({ queryKey: ['messages', 'convo', variables.convoId] });
            queryClient.invalidateQueries({ queryKey: ['messages', 'convo-details', variables.convoId] });
        },
    });
}

export function useEditGroupChatNameMutation() {
    const { agent } = useSession();
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ convoId, name }: { convoId: string; name: string }) => {
            if (!agent) throw new Error('Not authenticated');
            return chatApi.editGroup(agent, { convoId, name });
        },
        onSuccess: (data, variables) => {
            queryClient.invalidateQueries({ queryKey: ['messages', 'conversations'] });
            queryClient.invalidateQueries({ queryKey: ['messages', 'convo', variables.convoId] });
            queryClient.invalidateQueries({ queryKey: ['messages', 'convo-details', variables.convoId] });
        },
    });
}

export function useAddGroupMembersMutation() {
    const { agent } = useSession();
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ convoId, members }: { convoId: string; members: string[] }) => {
            if (!agent) throw new Error('Not authenticated');
            return chatApi.addMembers(agent, { convoId, members });
        },
        onSuccess: (data, variables) => {
            queryClient.invalidateQueries({ queryKey: ['messages', 'conversations'] });
            queryClient.invalidateQueries({ queryKey: ['messages', 'convo', variables.convoId] });
            queryClient.invalidateQueries({ queryKey: ['messages', 'convo-details', variables.convoId] });
        },
    });
}

export function useRemoveGroupMembersMutation() {
    const { agent } = useSession();
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ convoId, members }: { convoId: string; members: string[] }) => {
            if (!agent) throw new Error('Not authenticated');
            return chatApi.removeMembers(agent, { convoId, members });
        },
        onSuccess: (data, variables) => {
            queryClient.invalidateQueries({ queryKey: ['messages', 'conversations'] });
            queryClient.invalidateQueries({ queryKey: ['messages', 'convo', variables.convoId] });
            queryClient.invalidateQueries({ queryKey: ['messages', 'convo-details', variables.convoId] });
        },
    });
}

export function useCreateJoinLinkMutation() {
    const { agent } = useSession();
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ convoId, joinRule, requireApproval }: { convoId: string; joinRule: 'anyone' | 'none'; requireApproval: boolean }) => {
            if (!agent) throw new Error('Not authenticated');
            return chatApi.createJoinLink(agent, { convoId, joinRule, requireApproval });
        },
        onSuccess: (data, variables) => {
            queryClient.invalidateQueries({ queryKey: ['messages', 'conversations'] });
            queryClient.invalidateQueries({ queryKey: ['messages', 'convo', variables.convoId] });
            queryClient.invalidateQueries({ queryKey: ['messages', 'convo-details', variables.convoId] });
        },
    });
}

export function useDisableJoinLinkMutation() {
    const { agent } = useSession();
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ convoId }: { convoId: string }) => {
            if (!agent) throw new Error('Not authenticated');
            return chatApi.disableJoinLink(agent, { convoId });
        },
        onSuccess: (data, variables) => {
            queryClient.invalidateQueries({ queryKey: ['messages', 'conversations'] });
            queryClient.invalidateQueries({ queryKey: ['messages', 'convo', variables.convoId] });
            queryClient.invalidateQueries({ queryKey: ['messages', 'convo-details', variables.convoId] });
        },
    });
}

export function useRequestJoinGroupChatMutation() {
    const { agent } = useSession();
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ code }: { code: string }) => {
            if (!agent) throw new Error('Not authenticated');
            return chatApi.requestJoin(agent, { code });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['messages', 'conversations'] });
            queryClient.invalidateQueries({ queryKey: ['messages', 'unread-counts'] });
        },
    });
}

export function useJoinLinkPreviewsQuery(codes: string[] | undefined) {
    const { agent } = useSession();

    return useQuery({
        queryKey: ['messages', 'join-link-previews', codes],
        queryFn: async () => {
            if (!agent || !codes || codes.length === 0) {
                return null;
            }
            return chatApi.getJoinLinkPreviews(agent, { codes });
        },
        enabled: !!agent && !!codes && codes.length > 0,
    });
}

export function useConvoQuery(convoId: string | undefined) {
    const { agent } = useSession();

    return useQuery({
        queryKey: ['messages', 'convo-details', convoId],
        queryFn: async () => {
            if (!agent || !convoId) {
                throw new Error('Missing agent or convoId');
            }
            const res = await chatApi.getConvo(agent, { convoId });
            return res.convo;
        },
        enabled: !!agent && !!convoId,
    });
}

export function useListConvoMembersQuery(convoId: string | undefined, placeholderData?: any[]) {
    const { agent } = useSession();

    return useQuery({
        queryKey: ['messages', 'convo-members', convoId],
        queryFn: async () => {
            if (!agent || !convoId) throw new Error('Missing agent or convoId');
            const members: any[] = [];
            let cursor: string | undefined;
            do {
                const res = await (agent as any).chat.bsky.convo.getConvoMembers(
                    { convoId, cursor, limit: 50 },
                    { headers: (await import('@/core/config')).DM_SERVICE_HEADERS }
                );
                members.push(...(res.data?.members ?? []));
                cursor = res.data?.cursor;
            } while (cursor);
            return members;
        },
        enabled: !!agent && !!convoId,
        placeholderData,
        staleTime: 30 * 60 * 1000, // 30 minutes
    });
}
