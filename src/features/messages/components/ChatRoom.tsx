import React, { useState, useEffect, useMemo } from 'react';
import {
    View,
    StyleSheet,
    TextInput,
    TouchableOpacity,
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FlashList } from '@shopify/flash-list';

import { useTheme } from '@/design/theme';
import { AppText, Avatar, Icon, Header } from '@/design/components';
import { spacing } from '@/design/tokens/spacing';
import { radius } from '@/design/tokens/radius';
import { fontSize } from '@/design/tokens/typography';
import { useSession } from '@/core/state/session';
import { useConvoMessagesQuery, useSendMessageMutation } from '../hooks/useConvoMessages';
import { useMarkConvoRead, useAcceptConvoMutation, useLeaveConvoMutation } from '../hooks/useConversations';
import { MessageBubble } from './MessageBubble';
import { chatApi } from '../api/chatApi';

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
        return data.pages.flatMap((page) => [...page.messages].reverse());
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
                <ActivityIndicator size="large" color={theme.colors.primary} />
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
                    renderItem={({ item }) => (
                        <MessageBubble message={item as any} convoId={convoId} isGroup={isGroup} />
                    )}
                    ListFooterComponent={() =>
                        isFetchingNextPage ? (
                            <View style={styles.footerLoader}>
                                <ActivityIndicator size="small" color={theme.colors.primary} />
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
                            paddingBottom: insets.bottom > 0 ? insets.bottom : 16,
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
                        <TouchableOpacity
                            onPress={handleIgnore}
                            style={[styles.bannerButton, styles.ignoreButton, { borderColor: theme.colors.border }]}
                            accessibilityLabel={t('messages.ignore') || 'Ignore'}
                            accessibilityRole="button"
                            disabled={leaveMutation.isPending || acceptMutation.isPending}
                        >
                            <AppText style={{ color: theme.colors.textPrimary, fontWeight: '600' }}>
                                {t('messages.ignore') || 'Ignore'}
                            </AppText>
                        </TouchableOpacity>
                        <TouchableOpacity
                            onPress={handleAccept}
                            style={[styles.bannerButton, styles.acceptButton, { backgroundColor: theme.colors.primary }]}
                            accessibilityLabel={t('messages.accept') || 'Accept'}
                            accessibilityRole="button"
                            disabled={leaveMutation.isPending || acceptMutation.isPending}
                        >
                            <AppText style={{ color: theme.colors.onPrimary, fontWeight: '600' }}>
                                {t('messages.accept') || 'Accept'}
                            </AppText>
                        </TouchableOpacity>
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
        paddingHorizontal: 24,
        paddingTop: 20,
        borderTopWidth: 0.5,
        alignItems: 'center',
    },
    bannerTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        marginBottom: 6,
    },
    bannerDescription: {
        fontSize: 14,
        textAlign: 'center',
        marginBottom: 20,
        lineHeight: 20,
    },
    bannerActions: {
        flexDirection: 'row',
        gap: 16,
        width: '100%',
        paddingBottom: 4,
    },
    bannerButton: {
        flex: 1,
        height: 44,
        borderRadius: 22,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
    },
    ignoreButton: {},
    acceptButton: {
        borderWidth: 0,
    },
});
