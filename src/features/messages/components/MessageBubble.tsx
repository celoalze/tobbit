import React, { useState, useMemo } from 'react';
import { View, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';

import { AppText, Icon, Avatar, Modal } from '@/design/components';
import { RichTextRenderer } from '@/core/utils/RichTextRenderer';
import { spacing } from '@/design/tokens/spacing';
import { radius } from '@/design/tokens/radius';
import { fontSize, fontWeight, lineHeight } from '@/design/tokens/typography';
import { useTheme } from '@/design/theme';
import { useSession } from '@/core/state/session';
import { formatDateTime } from '@/core/utils/format';
import { useDeleteMessageMutation, useAddReactionMutation, useRemoveReactionMutation } from '../hooks/useConvoMessages';
import { upsertProfileCache } from '@/core/state/profileCache';

interface MessageBubbleProps {
    message: any;
    convoId: string;
    isGroup?: boolean;
    senderProfile?: any;
    onReply?: (message: any) => void;
    convoDetails?: any;
}

export const MessageBubble = React.memo(function MessageBubble({
    message,
    convoId,
    isGroup = false,
    senderProfile,
    onReply,
    convoDetails,
}: MessageBubbleProps) {
    const { t } = useTranslation();
    const theme = useTheme();
    const { agent, session } = useSession();
    const deleteMessage = useDeleteMessageMutation();
    const addReaction = useAddReactionMutation();
    const removeReaction = useRemoveReactionMutation();
    const queryClient = useQueryClient();

    const [actionsVisible, setActionsVisible] = useState(false);

    const msg = message as any;
    const isDeleted = msg.$type === 'chat.bsky.convo.defs#deletedMessageView';
    const isSystem = msg.$type === 'chat.bsky.convo.defs#systemMessageView';

    const isOwnMessage = !isSystem && !isDeleted && msg.sender?.did === session?.did;

    const { data: fallbackProfile } = useQuery({
        queryKey: ['profile', msg.sender?.did],
        queryFn: async () => {
            if (!agent || !msg.sender?.did) return null;
            const { data } = await agent.getProfile({ actor: msg.sender.did });
            upsertProfileCache(data);
            return data;
        },
        enabled: !!agent && !!msg.sender?.did && !senderProfile && !isOwnMessage && isGroup,
        staleTime: 1000 * 60 * 10,
        gcTime: 1000 * 60 * 60,
        placeholderData: (prev) => prev ?? (queryClient.getQueryData(['profile', msg.sender?.did]) as any),
    });

    const profile = senderProfile || fallbackProfile;

    const handleLongPress = () => {
        if (isSystem || isDeleted) return;
        setActionsVisible(true);
    };

    const formattedTime = msg.sentAt
        ? formatDateTime(msg.sentAt, undefined, { hour: '2-digit', minute: '2-digit' })
        : '';

    const otherMember = useMemo(() => {
        if (!convoDetails || !session?.did) return null;
        return convoDetails.members.find((m: any) => m.did !== session.did);
    }, [convoDetails, session]);

    // Group reactions by emoji and count them
    const groupedReactions = useMemo(() => {
        if (!msg.reactions) return [];
        const groups: { [value: string]: { count: number; userReacted: boolean } } = {};
        for (const r of msg.reactions) {
            const val = r.value;
            if (!groups[val]) {
                groups[val] = { count: 0, userReacted: false };
            }
            groups[val].count += 1;
            if (r.sender?.did === session?.did) {
                groups[val].userReacted = true;
            }
        }
        return Object.entries(groups).map(([value, info]) => ({
            value,
            ...info,
        }));
    }, [msg.reactions, session?.did]);

    const handleToggleReaction = (value: string, userReacted: boolean) => {
        if (userReacted) {
            removeReaction.mutate({ convoId, messageId: msg.id, value });
        } else {
            addReaction.mutate({ convoId, messageId: msg.id, value });
        }
    };

    const quickEmojis = ['👍', '❤️', '😂', '😮', '😢', '🙏', '🎉', '🔥'];

    const handleQuickReaction = (emoji: string) => {
        setActionsVisible(false);
        const userReacted = (msg.reactions || []).some(
            (r: any) => r.value === emoji && r.sender?.did === session?.did
        );
        handleToggleReaction(emoji, userReacted);
    };

    const renderReplyPreview = () => {
        if (!msg.replyTo) return null;

        const parent = msg.replyTo;
        const parentIsDeleted = parent.$type === 'chat.bsky.convo.defs#deletedMessageView';
        
        let parentText = '';
        let parentSenderName = '';
        
        if (parentIsDeleted) {
            parentText = t('messages.deletedMessage') || 'This message was deleted.';
            parentSenderName = t('messages.deletedUser') || 'Deleted User';
        } else {
            parentText = parent.text || '';
            const parentSenderDid = parent.sender?.did;
            if (parentSenderDid === session?.did) {
                parentSenderName = t('messages.you') || 'You';
            } else if (isGroup && convoDetails?.members) {
                const member = convoDetails.members.find((m: any) => m.did === parentSenderDid);
                parentSenderName = member?.displayName || member?.handle || parentSenderDid || '';
            } else if (otherMember && parentSenderDid === otherMember.did) {
                parentSenderName = otherMember.displayName || otherMember.handle || '';
            } else {
                parentSenderName = parentSenderDid || '';
            }
        }

        return (
            <View
                style={[
                    styles.replyPreviewBubble,
                    {
                        backgroundColor: theme.colors.surfaceVariant,
                        borderLeftColor: theme.colors.primary,
                    },
                ]}
            >
                <AppText
                    variant="caption"
                    style={{
                        fontWeight: 'bold',
                        color: theme.colors.primary,
                        fontSize: fontSize.xs,
                    }}
                    numberOfLines={1}
                >
                    {parentSenderName}
                </AppText>
                <AppText
                    variant="caption"
                    style={{
                        color: theme.colors.textSecondary,
                        fontSize: fontSize.xs,
                    }}
                    numberOfLines={1}
                >
                    {parentText}
                </AppText>
            </View>
        );
    };

    if (isSystem) {
        return (
            <View style={styles.systemWrapper}>
                <AppText
                    variant="captionMuted"
                    style={{
                        textAlign: 'center',
                        fontSize: fontSize.xs,
                        fontWeight: 'medium',
                    }}
                >
                    {msg.text || t('messages.systemMessage') || '[System message]'}
                </AppText>
            </View>
        );
    }

    if (isDeleted) {
        return (
            <View style={[styles.wrapper, isOwnMessage ? styles.ownWrapper : styles.otherWrapper]}>
                <View
                    style={[
                        styles.bubble,
                        {
                            backgroundColor: theme.colors.surfaceVariant,
                            borderBottomLeftRadius: theme.radius.sm,
                        },
                    ]}
                >
                    <AppText
                        style={{
                            color: theme.colors.textSecondary,
                            fontSize: fontSize.sm,
                            fontStyle: 'italic',
                            lineHeight: fontSize.sm * lineHeight.normal,
                        }}
                    >
                        {t('messages.deletedMessage') || 'This message was deleted.'}
                    </AppText>
                </View>
            </View>
        );
    }

    return (
        <View style={[styles.wrapper, isOwnMessage ? styles.ownWrapper : styles.otherWrapper]}>
            {!isOwnMessage && isGroup && msg.sender && (
                <View style={styles.senderAvatarContainer}>
                    <Avatar uri={profile?.avatar} label={profile?.displayName || profile?.handle || msg.sender.did} size={28} />
                </View>
            )}

            <View style={[styles.messageContentStack, isOwnMessage ? { alignItems: 'flex-end' } : { alignItems: 'flex-start' }]}>
                {!isOwnMessage && isGroup && msg.sender && (
                    <AppText style={[styles.senderName, { color: theme.colors.textSecondary }]}>
                        {profile?.displayName || profile?.handle || msg.sender.did}
                    </AppText>
                )}

                {/* Reply context if present */}
                {renderReplyPreview()}

                <TouchableOpacity
                    onLongPress={handleLongPress}
                    activeOpacity={0.85}
                    style={[
                        styles.bubble,
                        isOwnMessage
                            ? {
                                  backgroundColor: theme.colors.primary,
                                  borderBottomRightRadius: theme.radius.sm,
                              }
                            : {
                                  backgroundColor: theme.colors.surfaceVariant,
                                  borderBottomLeftRadius: theme.radius.sm,
                              },
                    ]}
                    accessibilityLabel={`${isOwnMessage ? 'You' : profile?.displayName || 'Other'}: ${msg.text}`}
                    accessibilityRole="text"
                >
                    <AppText
                        variant="body"
                        style={{
                            color: isOwnMessage ? theme.colors.onPrimary : theme.colors.textPrimary,
                        }}
                    >
                        {msg.facets?.length ? (
                            <RichTextRenderer
                                text={msg.text}
                                facets={msg.facets}
                                linkColor={isOwnMessage ? theme.colors.onPrimary : undefined}
                                style={{
                                    color: isOwnMessage ? theme.colors.onPrimary : theme.colors.textPrimary,
                                }}
                            />
                        ) : (
                            msg.text
                        )}
                    </AppText>
                </TouchableOpacity>

                {/* Grouped Reactions display */}
                {groupedReactions.length > 0 && (
                    <View style={[styles.reactionsContainer, isOwnMessage ? { alignSelf: 'flex-end' } : { alignSelf: 'flex-start' }]}>
                        {groupedReactions.map((reaction) => (
                            <TouchableOpacity
                                key={reaction.value}
                                onPress={() => handleToggleReaction(reaction.value, reaction.userReacted)}
                                style={[
                                    styles.reactionPill,
                                    {
                                        backgroundColor: reaction.userReacted
                                            ? (theme.isDark ? 'rgba(15, 115, 255, 0.15)' : 'rgba(15, 115, 255, 0.1)')
                                            : theme.colors.surfaceVariant,
                                        borderColor: reaction.userReacted
                                            ? theme.colors.primary
                                            : theme.colors.border,
                                    },
                                ]}
                            >
                                <AppText style={styles.reactionEmoji}>{reaction.value}</AppText>
                                <AppText
                                    style={[
                                        styles.reactionCount,
                                        {
                                            color: reaction.userReacted
                                                ? theme.colors.primary
                                                : theme.colors.textSecondary,
                                        },
                                    ]}
                                >
                                    {reaction.count}
                                </AppText>
                            </TouchableOpacity>
                        ))}
                    </View>
                )}
            </View>

            {/* Actions & Reactions Modal */}
            <Modal
                visible={actionsVisible}
                onDismiss={() => setActionsVisible(false)}
                contentContainerStyle={{
                    width: 320,
                    padding: spacing.md,
                }}
            >
                {/* Horizontal Quick Reactions Bar */}
                <View style={[styles.quickReactionsRow, { borderBottomColor: theme.colors.border }]}>
                    {quickEmojis.map((emoji) => {
                        const hasReacted = (msg.reactions || []).some(
                            (r: any) => r.value === emoji && r.sender?.did === session?.did
                        );
                        return (
                            <TouchableOpacity
                                key={emoji}
                                onPress={() => handleQuickReaction(emoji)}
                                style={[
                                    styles.quickEmojiButton,
                                    hasReacted && {
                                        backgroundColor: theme.colors.surfaceVariant,
                                        borderRadius: theme.radius.sm,
                                    },
                                ]}
                            >
                                <AppText style={styles.quickEmojiText}>{emoji}</AppText>
                            </TouchableOpacity>
                        );
                    })}
                </View>

                {/* Vertical Actions list */}
                <View style={styles.actionsList}>
                    {onReply && (
                        <TouchableOpacity
                            onPress={() => {
                                setActionsVisible(false);
                                onReply(msg);
                            }}
                            style={styles.actionRow}
                        >
                            <Icon name="arrow-reply" size={20} color={theme.colors.textPrimary} />
                            <AppText style={[styles.actionText, { color: theme.colors.textPrimary }]}>
                                {t('messages.reply') || 'Reply'}
                            </AppText>
                        </TouchableOpacity>
                    )}

                    <TouchableOpacity
                        onPress={async () => {
                            setActionsVisible(false);
                            if (msg.text) {
                                await Clipboard.setStringAsync(msg.text);
                            }
                        }}
                        style={styles.actionRow}
                    >
                        <Icon name="copy" size={20} color={theme.colors.textPrimary} />
                        <AppText style={[styles.actionText, { color: theme.colors.textPrimary }]}>
                            {t('messages.copyText') || 'Copy text'}
                        </AppText>
                    </TouchableOpacity>

                    {isOwnMessage && (
                        <TouchableOpacity
                            onPress={() => {
                                setActionsVisible(false);
                                Alert.alert(
                                    t('messages.deleteTitle') || 'Delete Message',
                                    t('messages.deleteConfirm') || 'Are you sure you want to delete this message for yourself?',
                                    [
                                        { text: t('common.cancel') || 'Cancel', style: 'cancel' },
                                        {
                                            text: t('common.delete') || 'Delete',
                                            style: 'destructive',
                                            onPress: () => {
                                                deleteMessage.mutate({ convoId, messageId: msg.id });
                                            },
                                        },
                                    ]
                                );
                            }}
                            style={styles.actionRow}
                        >
                            <Icon name="delete" size={20} color={theme.colors.error || '#ef4444'} />
                            <AppText style={[styles.actionText, { color: theme.colors.error || '#ef4444' }]}>
                                {t('common.delete') || 'Delete'}
                            </AppText>
                        </TouchableOpacity>
                    )}
                </View>
            </Modal>
        </View>
    );
});

const styles = StyleSheet.create({
    wrapper: {
        flexDirection: 'row',
        marginVertical: spacing.xxs,
        paddingHorizontal: spacing.sm,
        width: '100%',
        transform: [{ scaleY: -1 }],
    },
    ownWrapper: {
        justifyContent: 'flex-end',
    },
    otherWrapper: {
        justifyContent: 'flex-start',
    },
    systemWrapper: {
        alignItems: 'center',
        justifyContent: 'center',
        marginVertical: spacing.xxs / 2,
        width: '100%',
        paddingHorizontal: spacing.sm,
        transform: [{ scaleY: -1 }],
    },
    senderAvatarContainer: {
        marginRight: spacing.xs,
        justifyContent: 'flex-end',
        marginBottom: spacing.xxs / 2,
    },
    messageContentStack: {
        flexDirection: 'column',
        maxWidth: '85%',
    },
    senderName: {
        fontSize: fontSize.xs,
        fontWeight: fontWeight.semiBold,
        marginBottom: spacing.xxs / 2,
        marginLeft: spacing.xxs,
    },
    bubble: {
        maxWidth: '100%',
        paddingHorizontal: spacing.sm,
        paddingVertical: spacing.xs,
        borderRadius: radius.lg,
    },
    replyPreviewBubble: {
        alignSelf: 'stretch',
        borderLeftWidth: 3,
        paddingHorizontal: spacing.xs,
        paddingVertical: spacing.xxs,
        borderRadius: radius.sm,
        marginBottom: spacing.xxs,
        opacity: 0.85,
    },
    reactionsContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        marginTop: spacing.xxs,
        gap: spacing.xxs,
    },
    reactionPill: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 0.5,
        borderRadius: radius.full,
        paddingHorizontal: spacing.xs,
        paddingVertical: spacing.xxs / 2,
    },
    reactionEmoji: {
        fontSize: fontSize.xs,
        marginRight: 2,
    },
    reactionCount: {
        fontSize: fontSize.xxs,
        fontWeight: fontWeight.bold,
    },
    quickReactionsRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingBottom: spacing.sm,
        borderBottomWidth: 0.5,
    },
    quickEmojiButton: {
        padding: spacing.xs,
        justifyContent: 'center',
        alignItems: 'center',
    },
    quickEmojiText: {
        fontSize: fontSize.lg,
    },
    actionsList: {
        marginTop: spacing.sm,
    },
    actionRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: spacing.sm,
    },
    actionText: {
        marginLeft: spacing.md,
        fontSize: fontSize.smPlus,
        fontWeight: fontWeight.medium,
    },
});
