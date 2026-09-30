import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { usePathname } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/core/state/session';
import { chatApi } from '../api/chatApi';

export function useMessagesSync() {
    const { agent, session } = useSession();
    const pathname = usePathname();
    const queryClient = useQueryClient();
    const latestRev = useRef<string | undefined>(undefined);
    const [appState, setAppState] = useState(AppState.currentState);
    const isFetching = useRef(false);

    // Keep track of AppState changes to stop polling when in background
    useEffect(() => {
        const sub = AppState.addEventListener('change', (nextState) => {
            setAppState(nextState);
        });
        return () => sub.remove();
    }, []);

    // Extract active convoId from path: /messages/[convoId]
    const activeConvoId = (() => {
        const match = pathname.match(/^\/messages\/([^/]+)$/);
        if (match && match[1] !== 'requests' && match[1] !== 'new') {
            return match[1];
        }
        return null;
    })();

    const isAppActive = appState === 'active';
    const pollInterval = isAppActive && agent ? (activeConvoId ? 5000 : 15000) : null;

    // Fetch initial rev (cursor) if not set yet — with retry, senão o poll nunca inicia
    useEffect(() => {
        if (!agent || !session) {
            latestRev.current = undefined;
            return;
        }

        let isMounted = true;
        let retries = 0;
        async function fetchInitialCursor() {
            try {
                const data = await chatApi.getLog(agent, {});
                if (isMounted && data.cursor) {
                    latestRev.current = data.cursor;
                }
            } catch (err) {
                if (!isMounted) return;
                retries += 1;
                if (retries <= 3) {
                    // backoff 2s/4s/8s
                    setTimeout(() => {
                        if (isMounted && latestRev.current === undefined) fetchInitialCursor();
                    }, 2000 * retries);
                } else {
                    console.error('[MessagesSync] Failed to fetch initial cursor:', err);
                }
            }
        }

        if (latestRev.current === undefined) {
            fetchInitialCursor();
        }

        return () => {
            isMounted = false;
        };
    }, [agent, session]);

    // Polling effect
    useEffect(() => {
        if (!agent || !pollInterval || latestRev.current === undefined) {
            return;
        }

        const intervalId = setInterval(async () => {
            if (isFetching.current) return;
            isFetching.current = true;

            try {
                const response = await chatApi.getLog(agent, {
                    cursor: latestRev.current,
                });

                if (response.logs && response.logs.length > 0) {
                    let maxRev = latestRev.current;
                    let shouldUpdateConvosList = false;
                    let shouldUpdateUnreadCount = false;
                    let shouldUpdateRequestsList = false;
                    let shouldUpdateConvoDetails = false;
                    const affectedConvoIds = new Set<string>();
                    const insertedMessageIds = new Set<string>();

                    for (const ev of response.logs) {
                        const evAny = ev as any;
                        if (evAny.rev && (maxRev === undefined || evAny.rev > maxRev)) {
                            maxRev = evAny.rev;
                        }

                        const type = evAny.$type || '';

                        if (type.includes('logCreateMessage')) {
                            const createEv = ev as any;
                            shouldUpdateConvosList = true;
                            shouldUpdateUnreadCount = true;
                            if (createEv.convoId) {
                                affectedConvoIds.add(createEv.convoId);

                                // Append message directly into thread cache to show it instantly
                                if (createEv.message) {
                                    insertedMessageIds.add(`${createEv.convoId}:${createEv.message.id}`);
                                    queryClient.setQueryData(
                                        ['messages', 'convo', createEv.convoId],
                                        (old: any) => {
                                            if (!old) return old;
                                            const pages = old.pages || [];
                                            const alreadyExists = pages.some((page: any) =>
                                                page.messages?.some((msg: any) => msg.id === createEv.message.id)
                                            );
                                            if (alreadyExists) return old;

                                            const newPages = [...pages];
                                            if (newPages.length > 0) {
                                                newPages[0] = {
                                                    ...newPages[0],
                                                    messages: [createEv.message, ...(newPages[0].messages || [])],
                                                };
                                            }
                                            return { ...old, pages: newPages };
                                        }
                                    );
                                }
                            }
                        } else if (type.includes('logDeleteMessage')) {
                            const deleteEv = ev as any;
                            shouldUpdateConvosList = true;
                            if (deleteEv.convoId) {
                                affectedConvoIds.add(deleteEv.convoId);
                            }
                        } else if (type.includes('logRead')) {
                            shouldUpdateConvosList = true;
                            shouldUpdateUnreadCount = true;
                            const readEv = ev as any;
                            if (readEv.convoId) {
                                affectedConvoIds.add(readEv.convoId);
                            }
                        } else if (
                            type.includes('logAccept') ||
                            type.includes('logLeave') ||
                            type.includes('logBeginConvo')
                        ) {
                            shouldUpdateConvosList = true;
                            shouldUpdateUnreadCount = true;
                            shouldUpdateRequestsList = true;
                        } else if (
                            type.includes('logMuteConvo') ||
                            type.includes('logUnmuteConvo') ||
                            type.includes('logLockConvo') ||
                            type.includes('logUnlockConvo') ||
                            type.includes('logAddMember') ||
                            type.includes('logRemoveMember') ||
                            type.includes('logMemberJoin') ||
                            type.includes('logMemberLeave') ||
                            type.includes('logEditGroup') ||
                            type.includes('JoinLink') ||
                            type.includes('JoinRequest')
                        ) {
                            // Mudanças de grupo/mute/join-link/requests: atualiza lista + detalhes
                            shouldUpdateConvosList = true;
                            shouldUpdateUnreadCount = true;
                            shouldUpdateRequestsList = true;
                            shouldUpdateConvoDetails = true;
                            const convoId = evAny.convoId;
                            if (convoId) affectedConvoIds.add(convoId);
                        } else if (
                            type.includes('logAddReaction') ||
                            type.includes('logRemoveReaction')
                        ) {
                            const convoId = evAny.convoId;
                            if (convoId) affectedConvoIds.add(convoId);
                        }
                    }

                    // Update the latest revision cursor
                    latestRev.current = maxRev;

                    // Trigger react-query updates/refetches
                    if (shouldUpdateConvosList) {
                        queryClient.invalidateQueries({ queryKey: ['messages', 'conversations'] });
                    }
                    if (shouldUpdateUnreadCount) {
                        queryClient.invalidateQueries({ queryKey: ['messages', 'unread-counts'] });
                    }
                    if (shouldUpdateRequestsList) {
                        queryClient.invalidateQueries({ queryKey: ['messages', 'requests'] });
                    }
                    if (shouldUpdateConvoDetails) {
                        queryClient.invalidateQueries({ queryKey: ['messages', 'convo-details'] });
                        queryClient.invalidateQueries({ queryKey: ['messages', 'convo-members'] });
                    }
                    affectedConvoIds.forEach((convoId) => {
                        // Pula refetch do thread quando já inserimos a mensagem via cache —
                        // evita flicker/substituição do optimistic insert
                        const needsThreadRefetch = (() => {
                            for (const key of insertedMessageIds) {
                                if (key.startsWith(`${convoId}:`)) return false;
                            }
                            return true;
                        })();
                        if (needsThreadRefetch) {
                            queryClient.invalidateQueries({ queryKey: ['messages', 'convo', convoId] });
                        } else {
                            // Só garante header/unread frescos; thread já está atualizado
                            queryClient.invalidateQueries({ queryKey: ['messages', 'convo', convoId], refetchType: 'none' });
                        }
                    });
                }
            } catch (err) {
                console.error('[MessagesSync] Poll failed:', err);
            } finally {
                isFetching.current = false;
            }
        }, pollInterval);

        return () => clearInterval(intervalId);
    }, [agent, pollInterval, queryClient]);
}
