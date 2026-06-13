import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/core/state/session';
import { chatApi } from '../api/chatApi';

export interface ChatSettings {
    allowIncoming: 'all' | 'none' | 'following';
    allowGroupInvites: 'all' | 'none' | 'following';
}

export function useChatSettingsQuery() {
    const { agent, session } = useSession();

    return useQuery<ChatSettings>({
        queryKey: ['messages', 'settings'],
        queryFn: async () => {
            if (!agent || !session?.did) {
                throw new Error('Not authenticated');
            }
            try {
                const data = await chatApi.getActorDeclaration(agent, session.did);
                return {
                    allowIncoming: (data.allowIncoming as any) || 'following',
                    allowGroupInvites: (data.allowGroupInvites as any) || (data.allowIncoming as any) || 'following',
                };
            } catch (err: any) {
                // If record self doesn't exist, PDS returns error or empty. 
                // Return default settings in that case.
                return {
                    allowIncoming: 'following',
                    allowGroupInvites: 'following',
                };
            }
        },
        enabled: !!agent && !!session?.did,
    });
}

export function useUpdateChatSettingsMutation() {
    const { agent, session } = useSession();
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (update: Partial<ChatSettings>) => {
            if (!agent || !session?.did) {
                throw new Error('Not authenticated');
            }

            // Get current cached settings to merge
            const current = queryClient.getQueryData<ChatSettings>(['messages', 'settings']) || {
                allowIncoming: 'following',
                allowGroupInvites: 'following',
            };

            const allowIncoming = update.allowIncoming ?? current.allowIncoming;
            const allowGroupInvites = update.allowGroupInvites ?? current.allowGroupInvites;

            return chatApi.putActorDeclaration(agent, {
                did: session.did,
                allowIncoming,
                allowGroupInvites,
            });
        },
        onMutate: async (update) => {
            // Cancel outgoing queries
            await queryClient.cancelQueries({ queryKey: ['messages', 'settings'] });

            // Snapshot previous value
            const previousSettings = queryClient.getQueryData(['messages', 'settings']);

            // Optimistically update
            queryClient.setQueryData(['messages', 'settings'], (old: any) => {
                if (!old) return old;
                return {
                    ...old,
                    ...update,
                };
            });

            return { previousSettings };
        },
        onError: (err, variables, context) => {
            if (context?.previousSettings) {
                queryClient.setQueryData(['messages', 'settings'], context.previousSettings);
            }
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['messages', 'settings'] });
            if (session?.did) {
                queryClient.invalidateQueries({ queryKey: ['profile', session.did] });
            }
        },
    });
}
