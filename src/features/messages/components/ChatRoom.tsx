import React, { useState, useEffect, useMemo } from 'react';
import {
    View,
    StyleSheet,
    TextInput,
    TouchableOpacity,
    KeyboardAvoidingView,
    Platform,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FlashList } from '@shopify/flash-list';

import { useTheme } from '@/design/theme';
import { AppText, Avatar, Icon, Header, Spinner, Button } from '@/design/components';
import { spacing } from '@/design/tokens/spacing';
import { radius } from '@/design/tokens/radius';
import { fontSize, fontWeight, lineHeight } from '@/design/tokens/typography';
import { useSession } from '@/core/state/session';
import { useConvoMessagesQuery, useSendMessageMutation } from '../hooks/useConvoMessages';
import { useMarkConvoRead, useAcceptConvoMutation, useLeaveConvoMutation } from '../hooks/useConversations';
import { MessageBubble } from './MessageBubble';
import { ChatDateDivider } from './ChatDateDivider';
import { chatApi } from '../api/chatApi';
import { isSameDay } from '@/core/utils/format';

interface ChatRoomProps {
    convoId: string;
}

export function ChatRoom({ convoId }: ChatRoomProps) {
    const { t } = useTranslation();
    const theme = useTheme();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const { agent, session } = useSession();
    const [inputText, setInputText] = useState('');
    const [convoDetails, setConvoDetails] = useState<any>(null);

    const {
        data,
        isLoading,
        fetchNextPage,
        hasNextPage,
        isFetchingNextPage,
    } = useConvoMessagesQuery(convoId);

    const sendMessage = useSendMessageMutation();
    const markRead = useMarkConvoRead();
    const acceptMutation = useAcceptConvoMutation();
    const leaveMutation = useLeaveConvoMutation();

    // Load conversation metadata (for header details)
    useEffect(() => {
        async function fetchDetails() {
            if (!agent || !convoId) return;
            try {
                const details = await chatApi.getConvo(agent, { convoId });
                setConvoDetails(details.convo);
            } catch (err) {
                console.error('Failed to get convo details:', err);
            }
        }
        fetchDetails();
    }, [convoId, agent]);

    // Mark conversation as read on load / mount (only if accepted)
    useEffect(() => {
        if (convoId && convoDetails?.status !== 'request') {
            markRead.mutate({ convoId });
        }
    }, [convoId, convoDetails]);

    // Extract other member's info
    const otherMember = useMemo(() => {
        if (!convoDetails || !session?.did) return null;
        return convoDetails.members.find((m: any) => m.did !== session.did);
    }, [convoDetails, session]);

    const isGroup = useMemo(() => {
        if (!convoDetails) return false;
        return (convoDetails.kind as any)?.$type === 'chat.bsky.convo.defs#groupConvo';
    }, [convoDetails]);

    const groupName = useMemo(() => {
        if (!convoDetails) return '';
        return (convoDetails.kind as any)?.name || t('messages.groupChat') || 'Group Chat';
    }, [convoDetails, t]);

    const groupAvatar = useMemo(() => {
        if (!convoDetails) return undefined;
        return (convoDetails.kind as any)?.avatar;
    }, [convoDetails]);

    const groupSubtitle = useMemo(() => {
        if (!convoDetails) return '';
        const count = convoDetails.members?.length || 0;
        return t('messages.groupMembersCount', { count }) || `${count} members`;
    }, [convoDetails, t]);

    // Flatten pages of messages into a single array.
    // Inverted list requires the newest messages to be at the index 0.
    const messages = useMemo(() => {
        if (!data) return [];
        const rawMessages = data.pages.flatMap((page) => [...page.messages].reverse());

        const items: any[] = [];
        for (let i = 0; i < rawMessages.length; i++) {
            const currentMsg = rawMessages[i] as any;

            // Add the message itself
            items.push(currentMsg);

            // Determine if we need to insert a divider below this message (which is older, so it is at index i+1 in the reverse chronological array)
            const nextMsg = rawMessages[i + 1] as any;
            if (!nextMsg) {
                // This is the oldest message in the thread. Insert a divider.
                items.push({
                    id: `divider-${currentMsg.id}`,
                    sentAt: currentMsg.sentAt,
                    isDivider: true,
                });
            } else {
                // If they are on different calendar days, insert a divider
                if (!isSameDay(currentMsg.sentAt, nextMsg.sentAt)) {
                    items.push({
                        id: `divider-${currentMsg.id}`,
                        sentAt: currentMsg.sentAt,
                        isDivider: true,
                    });
                }
            }
        }
        return items;
    }, [data]);

    const handleSend = () => {
        if (!inputText.trim()) return;
        const text = inputText.trim();
        setInputText('');

        sendMessage.mutate({ convoId, text });
        
        // Optimistically mark as read
        markRead.mutate({ convoId });
    };

    const handleAccept = () => {
        acceptMutation.mutate({ convoId }, {
            onSuccess: (data) => {
                // Instantly update local state to reflect accepted status
                setConvoDetails((prev: any) => prev ? { ...prev, status: 'accepted' } : prev);
            }
        });
    };

    const handleIgnore = () => {
        leaveMutation.mutate({ convoId }, {
            onSuccess: () => {
                router.back();
            }
        });
    };

    if (isLoading && !convoDetails) {
        return (
            <View style={styles.centerContainer}>
                <Spinner size="large" />
            </View>
        );
    }

    return (
        <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={[styles.container, { backgroundColor: theme.colors.background }]}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
        >
            {/* Header */}
            <View style={{ paddingTop: insets.top }}>
                <Header
                    showBackButton
                    borderBottom
                    leftContent={isGroup ? (
                        <View style={{ paddingLeft: theme.spacing.xs }}>
                            <Avatar uri={groupAvatar} label={groupName} size={36} />
                        </View>
                    ) : otherMember ? (
                        <View style={{ paddingLeft: theme.spacing.xs }}>
                            <Avatar uri={otherMember.avatar} label={otherMember.displayName || otherMember.handle} size={36} />
                        </View>
                    ) : null}
                    title={isGroup ? groupName : otherMember ? (otherMember.displayName || otherMember.handle) : ''}
                    subtitle={isGroup ? groupSubtitle : otherMember ? `@${otherMember.handle}` : ''}
                />
            </View>

            {/* Message Thread */}
            <View style={styles.threadContainer}>
                <FlashList
                    data={messages}
                    keyExtractor={(item) => (item as any).id}
                    style={{ transform: [{ scaleY: -1 }] }}
                    onEndReached={() => {
                        if (hasNextPage && !isFetchingNextPage) {
                            fetchNextPage();
                        }
                    }}
                    onEndReachedThreshold={0.5}
                    renderItem={({ item }) => {
                        const chatItem = item as any;
                        if (chatItem.isDivider) {
                            return <ChatDateDivider date={chatItem.sentAt} />;
                        }
                        return (
                            <MessageBubble message={chatItem} convoId={convoId} isGroup={isGroup} />
                        );
                    }}
                    getItemType={(item) => {
                        return (item as any).isDivider ? 'divider' : 'message';
                    }}
                    ListFooterComponent={() =>
                        isFetchingNextPage ? (
                            <View style={styles.footerLoader}>
                                <Spinner size="small" />
                            </View>
                        ) : null
                    }
                />
            </View>

            {/* Input Bar or Request Banner */}
            {convoDetails?.status === 'request' ? (
                <View
                    style={[
                        styles.bannerContainer,
                        {
                            borderTopColor: theme.colors.border,
                            paddingBottom: insets.bottom > 0 ? insets.bottom : spacing.sm,
                            backgroundColor: theme.colors.surfaceVariant,
                        },
                    ]}
                >
                    <AppText style={[styles.bannerTitle, { color: theme.colors.textPrimary }]}>
                        {t('messages.requestBannerTitle') || 'Message Request'}
                    </AppText>
                    <AppText style={[styles.bannerDescription, { color: theme.colors.textSecondary }]}>
                        {t('messages.requestBannerDescription') || 'Do you want to accept this message request? They won\'t know you\'ve seen their message until you accept.'}
                    </AppText>
                    <View style={styles.bannerActions}>
                        <Button
                            label={t('messages.ignore') || 'Ignore'}
                            onPress={handleIgnore}
                            variant="outline"
                            style={{ flex: 1 }}
                            disabled={leaveMutation.isPending || acceptMutation.isPending}
                            loading={leaveMutation.isPending}
                        />
                        <Button
                            label={t('messages.accept') || 'Accept'}
                            onPress={handleAccept}
                            variant="primary"
                            style={{ flex: 1 }}
                            disabled={leaveMutation.isPending || acceptMutation.isPending}
                            loading={acceptMutation.isPending}
                        />
                    </View>
                </View>
            ) : (
                <View
                    style={[
                        styles.inputBar,
                        {
                            borderTopColor: theme.colors.border,
                            paddingBottom: insets.bottom > 0 ? insets.bottom : spacing.xs,
                            backgroundColor: theme.colors.background,
                        },
                    ]}
                >
                    <View
                        style={[
                            styles.inputContainer,
                            {
                                backgroundColor: theme.colors.surfaceVariant,
                            },
                        ]}
                    >
                        <TouchableOpacity
                            onPress={() => {}} // Future emoji pad trigger
                            style={styles.iconButton}
                            accessibilityLabel="Emoji"
                            accessibilityRole="button"
                        >
                            <Icon name="emoji" size={24} color={theme.colors.textSecondary} />
                        </TouchableOpacity>

                        <TextInput
                            value={inputText}
                            onChangeText={setInputText}
                            placeholder={t('messages.typePlaceholder') || 'Type a message...'}
                            style={[
                                styles.textInput,
                                {
                                    color: theme.colors.textPrimary,
                                },
                            ]}
                            multiline
                        />

                        <TouchableOpacity
                            onPress={handleSend}
                            disabled={!inputText.trim()}
                            style={[
                                styles.sendButton,
                                {
                                    backgroundColor: theme.colors.primary,
                                    opacity: inputText.trim() ? 1 : 0.5,
                                },
                            ]}
                            accessibilityLabel={t('messages.send') || 'Send Message'}
                            accessibilityRole="button"
                        >
                            <Icon name="send" size={18} color={theme.colors.onPrimary} />
                        </TouchableOpacity>
                    </View>
                </View>
            )}
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    centerContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    threadContainer: {
        flex: 1,
    },
    footerLoader: {
        paddingVertical: 12,
        alignItems: 'center',
    },
    inputBar: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        paddingHorizontal: spacing.sm,
        paddingTop: spacing.xs,
        borderTopWidth: 0.5,
    },
    inputContainer: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: spacing.xs,
        minHeight: spacing.xxl,
        maxHeight: 120,
        paddingVertical: spacing.xxs,
        borderRadius: radius.full,
    },
    iconButton: {
        padding: spacing.xxs,
        marginRight: spacing.xs,
    },
    textInput: {
        flex: 1,
        fontSize: fontSize.smPlus,
        paddingVertical: spacing.xxs,
        paddingHorizontal: 0,
    },
    sendButton: {
        marginLeft: spacing.xs,
        width: spacing.lg,
        height: spacing.lg,
        borderRadius: radius.full,
        justifyContent: 'center',
        alignItems: 'center',
    },
    bannerContainer: {
        paddingHorizontal: spacing.md,
        paddingTop: spacing.sm,
        borderTopWidth: 1,
        alignItems: 'center',
    },
    bannerTitle: {
        fontSize: fontSize.mdPlus,
        fontWeight: fontWeight.bold,
        marginBottom: spacing.xs,
    },
    bannerDescription: {
        fontSize: fontSize.sm,
        textAlign: 'center',
        marginBottom: spacing.md,
        lineHeight: fontSize.sm * lineHeight.normal,
    },
    bannerActions: {
        flexDirection: 'row',
        gap: spacing.sm,
        width: '100%',
        paddingBottom: spacing.xxs,
    },
});
