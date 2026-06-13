import React from 'react';
import { View, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText, Icon, Avatar } from '@/design/components';
import { spacing } from '@/design/tokens/spacing';
import { radius } from '@/design/tokens/radius';
import { fontSize, fontWeight, lineHeight } from '@/design/tokens/typography';
import { useTheme } from '@/design/theme';
import { useSession } from '@/core/state/session';
import { formatDateTime } from '@/core/utils/format';
import { useDeleteMessageMutation } from '../hooks/useConvoMessages';

interface MessageBubbleProps {
    message: any;
    convoId: string;
    isGroup?: boolean;
}

export function MessageBubble({ message, convoId, isGroup = false }: MessageBubbleProps) {
    const { t } = useTranslation();
    const theme = useTheme();
    const { session } = useSession();
    const deleteMessage = useDeleteMessageMutation();

    const msg = message as any;
    const isDeleted = msg.$type === 'chat.bsky.convo.defs#deletedMessageView';
    const isSystem = msg.$type === 'chat.bsky.convo.defs#systemMessageView';

    const isOwnMessage = !isSystem && !isDeleted && msg.sender?.did === session?.did;

    const handleLongPress = () => {
        if (isSystem || isDeleted || !isOwnMessage) return;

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
    };

    const formattedTime = msg.sentAt
        ? formatDateTime(msg.sentAt, undefined, { hour: '2-digit', minute: '2-digit' })
        : '';

    if (isSystem) {
        return (
            <View style={styles.systemWrapper}>
                <AppText
                    variant="caption"
                    style={{
                        color: theme.colors.textSecondary,
                        textAlign: 'center',
                        fontStyle: 'italic',
                    }}
                >
                    {t('messages.systemMessage') || '[System message]'} - {formattedTime}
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
                    <View style={styles.timeContainer}>
                        <AppText
                            variant="caption"
                            style={{
                                color: theme.colors.textSecondary,
                                fontSize: fontSize.xxxs,
                                textAlign: 'right',
                            }}
                        >
                            {formattedTime}
                        </AppText>
                    </View>
                </View>
            </View>
        );
    }

    return (
        <View style={[styles.wrapper, isOwnMessage ? styles.ownWrapper : styles.otherWrapper]}>
            {!isOwnMessage && isGroup && msg.sender && (
                <View style={styles.senderAvatarContainer}>
                    <Avatar uri={msg.sender.avatar} label={msg.sender.displayName || msg.sender.handle} size={28} />
                </View>
            )}

            <View style={styles.messageContentStack}>
                {!isOwnMessage && isGroup && msg.sender && (
                    <AppText style={[styles.senderName, { color: theme.colors.textSecondary }]}>
                        {msg.sender.displayName || msg.sender.handle}
                    </AppText>
                )}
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
                    accessibilityLabel={`${isOwnMessage ? 'You' : msg.sender?.displayName || 'Other'}: ${msg.text}`}
                    accessibilityRole="text"
                >
                    <AppText
                        variant="body"
                        style={{
                            color: isOwnMessage ? theme.colors.onPrimary : theme.colors.textPrimary,
                        }}
                    >
                        {msg.text}
                    </AppText>
                    
                    <View style={styles.timeContainer}>
                        <AppText
                            variant="caption"
                            style={{
                                color: isOwnMessage ? 'rgba(255, 255, 255, 0.7)' : theme.colors.textSecondary,
                                fontSize: fontSize.xxxs,
                                textAlign: 'right',
                            }}
                        >
                            {formattedTime}
                        </AppText>
                    </View>
                </TouchableOpacity>
            </View>
        </View>
    );
}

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
        marginVertical: spacing.xs,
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
        alignItems: 'flex-start',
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
    timeContainer: {
        marginTop: spacing.xxs,
        alignSelf: 'flex-end',
    },
});
