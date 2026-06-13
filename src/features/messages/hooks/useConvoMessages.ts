import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/core/state/session';
import { chatApi } from '../api/chatApi';

export function useConvoMessagesQuery(convoId: string, limit = 50) {
    const { agent } = useSession();

    return useInfiniteQuery({
        queryKey: ['messages', 'convo', convoId],
        queryFn: async ({ pageParam }) => {
            if (!agent) {
                throw new Error('Not authenticated');
            }
            return chatApi.getMessages(agent, {
                convoId,
                limit,
                cursor: pageParam as string | undefined,
            });
        },
        initialPageParam: undefined as string | undefined,
        // Since messages are returned chronological (oldest first),
        // we paginate BACKWARDS (to older messages) using the cursor.
        getNextPageParam: (lastPage) => lastPage.cursor || undefined,
        enabled: !!agent && !!convoId,
    });
}

export function useSendMessageMutation() {
    const { agent, session } = useSession();
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ convoId, text }: { convoId: string; text: string }) => {
            if (!agent) {
                throw new Error('Not authenticated');
            }
            return chatApi.sendMessage(agent, { convoId, text });
        },
        onMutate: async (newMsg) => {
            // Cancel outgoing queries
            await queryClient.cancelQueries({ queryKey: ['messages', 'convo', newMsg.convoId] });

            // Snapshot previous value
            const previousMessages = queryClient.getQueryData(['messages', 'convo', newMsg.convoId]);

            // Construct optimistic message
            const optimisticMessage = {
                id: `temp-${Date.now()}`,
                rev: 'temp-rev',
                text: newMsg.text,
                sender: { did: session?.did || 'viewer' },
                sentAt: new Date().toISOString(),
                $type: 'chat.bsky.convo.defs#messageView',
            };

            // Optimistically update
            queryClient.setQueryData(['messages', 'convo', newMsg.convoId], (old: any) => {
                if (!old) return old;
                
                // clone pages structure
                const newPages = [...old.pages];
                if (newPages.length > 0) {
                    // Since the query returns oldest first, the first page (pages[0]) represents the most recent messages.
                    // Wait, let's verify: when we load convoId messages, the first fetch fetches the most recent messages.
                    // If we fetch again, pageParam (cursor) is passed to fetch older messages.
                    // So pages[0] contains the most recent messages.
                    // The messages within pages[0].messages are sorted oldest-to-newest.
                    // So the absolute most recent message is at pages[0].messages[pages[0].messages.length - 1].
                    // Thus, we append the optimistic message to the END of the first page's messages array.
                    newPages[0] = {
                        ...newPages[0],
                        messages: [...newPages[0].messages, optimisticMessage],
                    };
                }
                
                return {
                    ...old,
                    pages: newPages,
                };
            });

            return { previousMessages };
        },
        onError: (err, variables, context) => {
            // Rollback optimistic update
            if (context?.previousMessages) {
                queryClient.setQueryData(['messages', 'convo', variables.convoId], context.previousMessages);
            }
        },
        onSuccess: (data, variables) => {
            // Refetch or invalidate to sync true server state
            queryClient.invalidateQueries({ queryKey: ['messages', 'convo', variables.convoId] });
            // Invalidate conversations list to show new lastMessage
            queryClient.invalidateQueries({ queryKey: ['messages', 'conversations'] });
        },
    });
}

export function useDeleteMessageMutation() {
    const { agent } = useSession();
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ convoId, messageId }: { convoId: string; messageId: string }) => {
            if (!agent) {
                throw new Error('Not authenticated');
            }
            return chatApi.deleteMessageForSelf(agent, { convoId, messageId });
        },
        onSuccess: (data, variables) => {
            queryClient.invalidateQueries({ queryKey: ['messages', 'convo', variables.convoId] });
            queryClient.invalidateQueries({ queryKey: ['messages', 'conversations'] });
        },
    });
}
