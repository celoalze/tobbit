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
        // Páginas em ordem reversa: pages[0] = mais recentes, getNextPage busca
        // mais antigas via cursor. A thread inverte na UI (scaleY) — FlashList
        // v2 não tem prop `inverted`, por isso o hack documentado no ChatRoom.
        getNextPageParam: (lastPage) => lastPage.cursor || undefined,
        enabled: !!agent && !!convoId,
        staleTime: 1000 * 30,
    });
}

export function useSendMessageMutation() {
    const { agent, session } = useSession();
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ convoId, text, replyTo }: { convoId: string; text: string; replyTo?: string }) => {
            if (!agent) {
                throw new Error('Not authenticated');
            }
            // Facets (links/menções clicáveis) — mesmo padrão do Composer de posts.
            // Sem isso, URLs e @handles chegam como texto puro e a bubble não linka.
            let facets: any[] | undefined;
            try {
                const { RichText } = await import('@atproto/api');
                const rt = new RichText({ text });
                await rt.detectFacets(agent as any);
                facets = rt.facets as any;
            } catch {
                facets = undefined;
            }
            return chatApi.sendMessage(agent, { convoId, text, facets, replyTo });
        },
        onMutate: async (newMsg) => {
            // Cancel outgoing queries
            await queryClient.cancelQueries({ queryKey: ['messages', 'convo', newMsg.convoId] });

            // Snapshot previous value
            const previousMessages = queryClient.getQueryData(['messages', 'convo', newMsg.convoId]);

            // Try to find the replyTo parent message in the cache
            let replyToMessageView = undefined;
            if (newMsg.replyTo) {
                const cached = previousMessages as any;
                if (cached?.pages) {
                    for (const page of cached.pages) {
                        const found = page.messages.find((m: any) => m.id === newMsg.replyTo);
                        if (found) {
                            replyToMessageView = found;
                            break;
                        }
                    }
                }
            }

            // Construct optimistic message
            const optimisticMessage = {
                id: `temp-${Date.now()}`,
                rev: 'temp-rev',
                text: newMsg.text,
                sender: { did: session?.did || 'viewer' },
                sentAt: new Date().toISOString(),
                $type: 'chat.bsky.convo.defs#messageView',
                replyTo: replyToMessageView,
                reactions: [],
            };

            // Optimistically update
            queryClient.setQueryData(['messages', 'convo', newMsg.convoId], (old: any) => {
                if (!old) return old;

                // clone pages structure
                const newPages = [...old.pages];
                if (newPages.length > 0) {
                    // pages[0] guarda as mensagens mais recentes: prepend = aparece
                    // no fim da thread invertida (embaixo, como WhatsApp/Telegram).
                    newPages[0] = {
                        ...newPages[0],
                        messages: [optimisticMessage, ...newPages[0].messages],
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

export function useAddReactionMutation() {
    const { agent, session } = useSession();
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ convoId, messageId, value }: { convoId: string; messageId: string; value: string }) => {
            if (!agent) {
                throw new Error('Not authenticated');
            }
            return chatApi.addReaction(agent, { convoId, messageId, value });
        },
        onMutate: async ({ convoId, messageId, value }) => {
            await queryClient.cancelQueries({ queryKey: ['messages', 'convo', convoId] });
            const previousMessages = queryClient.getQueryData(['messages', 'convo', convoId]);

            queryClient.setQueryData(['messages', 'convo', convoId], (old: any) => {
                if (!old) return old;
                const newPages = old.pages.map((page: any) => {
                    const newMessages = page.messages.map((m: any) => {
                        if (m.id === messageId) {
                            const newReactions = [...(m.reactions || [])];
                            newReactions.push({
                                value,
                                sender: { did: session?.did || 'viewer' },
                                createdAt: new Date().toISOString(),
                                $type: 'chat.bsky.convo.defs#reactionView',
                            });
                            return { ...m, reactions: newReactions };
                        }
                        return m;
                    });
                    return { ...page, messages: newMessages };
                });
                return { ...old, pages: newPages };
            });

            return { previousMessages };
        },
        onError: (err, variables, context) => {
            if (context?.previousMessages) {
                queryClient.setQueryData(['messages', 'convo', variables.convoId], context.previousMessages);
            }
        },
        onSuccess: (data, variables) => {
            queryClient.invalidateQueries({ queryKey: ['messages', 'convo', variables.convoId] });
        },
    });
}

export function useRemoveReactionMutation() {
    const { agent, session } = useSession();
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ convoId, messageId, value }: { convoId: string; messageId: string; value: string }) => {
            if (!agent) {
                throw new Error('Not authenticated');
            }
            return chatApi.removeReaction(agent, { convoId, messageId, value });
        },
        onMutate: async ({ convoId, messageId, value }) => {
            await queryClient.cancelQueries({ queryKey: ['messages', 'convo', convoId] });
            const previousMessages = queryClient.getQueryData(['messages', 'convo', convoId]);

            queryClient.setQueryData(['messages', 'convo', convoId], (old: any) => {
                if (!old) return old;
                const newPages = old.pages.map((page: any) => {
                    const newMessages = page.messages.map((m: any) => {
                        if (m.id === messageId) {
                            const newReactions = (m.reactions || []).filter(
                                (r: any) => !(r.value === value && r.sender.did === session?.did)
                            );
                            return { ...m, reactions: newReactions };
                        }
                        return m;
                    });
                    return { ...page, messages: newMessages };
                });
                return { ...old, pages: newPages };
            });

            return { previousMessages };
        },
        onError: (err, variables, context) => {
            if (context?.previousMessages) {
                queryClient.setQueryData(['messages', 'convo', variables.convoId], context.previousMessages);
            }
        },
        onSuccess: (data, variables) => {
            queryClient.invalidateQueries({ queryKey: ['messages', 'convo', variables.convoId] });
        },
    });
}
