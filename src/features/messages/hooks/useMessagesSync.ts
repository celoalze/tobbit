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

    // Fetch initial rev (cursor) if not set yet
    useEffect(() => {
        if (!agent || !session) {
            latestRev.current = undefined;
            return;
        }

        let isMounted = true;
        async function fetchInitialCursor() {
            try {
                const data = await chatApi.getLog(agent, {});
                if (isMounted && data.cursor) {
                    latestRev.current = data.cursor;
                }
            } catch (err) {
                console.error('[MessagesSync] Failed to fetch initial cursor:', err);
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
                    const affectedConvoIds = new Set<string>();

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
                            type.includes('logLeave')
                        ) {
                            shouldUpdateConvosList = true;
                            shouldUpdateUnreadCount = true;
                            shouldUpdateRequestsList = true;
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
                    affectedConvoIds.forEach((convoId) => {
                        queryClient.invalidateQueries({ queryKey: ['messages', 'convo', convoId] });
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
