import React from 'react';
import { useTranslation } from 'react-i18next';
import { View, StyleSheet, Pressable } from 'react-native';

import { useTheme } from '@/design/theme';
import { useSession } from '@/core/state/session';
import { formatRelativeTime } from '@/core/utils/format';
import { InboxProfileRow } from '@/features/inbox/InboxProfileRow';
import { Button } from '@/design/components';
import { GroupAvatarStack } from './GroupAvatarStack';
import { useAcceptConvoMutation, useLeaveConvoMutation } from '../hooks/useConversations';
import { ConvoItemProps } from '../types';
import { spacing } from '@/design/tokens/spacing';

export function ConvoItem({ convo, isActive, onPress, isRequest = false }: ConvoItemProps & { isRequest?: boolean }) {
    const { t } = useTranslation();
    const theme = useTheme();
    const { session } = useSession();

    const acceptMutation = useAcceptConvoMutation();
    const leaveMutation = useLeaveConvoMutation();

    const isGroup = (convo.kind as any)?.$type === 'chat.bsky.convo.defs#groupConvo';
    const otherMember = convo.members.find((m) => m.did !== session?.did);

    if (!isGroup && !otherMember) {
        return null;
    }

    const unread = convo.unreadCount > 0;

    // Determine preview text for the last message
    const getLastMessagePreview = () => {
        const lastMsg = convo.lastMessage as any;
        if (!lastMsg) {
            return t('messages.noMessages') || '[No messages]';
        }

        const type = lastMsg.$type;
        if (type === 'chat.bsky.convo.defs#deletedMessageView') {
            return t('messages.deletedMessage') || '[Deleted message]';
        }

        if (type === 'chat.bsky.convo.defs#systemMessageView') {
            return t('messages.systemMessage') || '[System message]';
        }

        // Standard message view
        const senderProfile = convo.members.find((m: any) => m.did === lastMsg.sender?.did);
        const prefix = isGroup && lastMsg.sender?.did !== session?.did
            ? `${senderProfile?.displayName || senderProfile?.handle || lastMsg.sender?.did || ''}: `
            : '';
        return `${prefix}${(lastMsg as any).text || ''}`;
    };

    const lastMsg = convo.lastMessage as any;
    const lastMessageTime = lastMsg?.sentAt
        ? formatRelativeTime(lastMsg.sentAt)
        : '';

    const profileToShow = isGroup ? {
        did: convo.id,
        handle: 'group',
        displayName: (convo.kind as any)?.name || t('messages.groupChat') || 'Group Chat',
        avatar: (convo.kind as any)?.avatar,
    } : otherMember;

    const handleAccept = () => {
        acceptMutation.mutate({ convoId: convo.id });
    };

    const handleIgnore = () => {
        leaveMutation.mutate({ convoId: convo.id });
    };

    // Construct the avatar stack
    const avatars = isGroup
        ? convo.members.map((m: any) => m.avatar)
        : [profileToShow?.avatar];

    const avatarElement = (
        <GroupAvatarStack avatars={avatars} size={48} />
    );

    if (!isRequest) {
        return (
            <InboxProfileRow
                profile={profileToShow as any}
                onPress={onPress}
                isActive={isActive}
                isUnread={unread}
                subtitle={getLastMessagePreview()}
                time={lastMessageTime}
                avatarElement={avatarElement}
            />
        );
    }

    return (
        <View style={{ paddingBottom: spacing.sm }}>
            <InboxProfileRow
                profile={profileToShow as any}
                onPress={onPress}
                isActive={isActive}
                isUnread={unread}
                subtitle={getLastMessagePreview()}
                time={lastMessageTime}
                avatarElement={avatarElement}
                style={{ paddingBottom: 0 }}
            />
            <Pressable onPress={(e) => e.stopPropagation()} style={styles.actionsRow}>
                <Button
                    label={t('messages.accept') || 'Accept'}
                    onPress={handleAccept}
                    variant="primary"
                    size="sm"
                    style={styles.actionButton}
                    disabled={acceptMutation.isPending || leaveMutation.isPending}
                    loading={acceptMutation.isPending}
                />
                <Button
                    label={t('messages.ignore') || 'Ignore'}
                    onPress={handleIgnore}
                    variant="secondary"
                    size="sm"
                    style={styles.actionButton}
                    disabled={acceptMutation.isPending || leaveMutation.isPending}
                    loading={leaveMutation.isPending}
                />
            </Pressable>
        </View>
    );
}

const styles = StyleSheet.create({
    actionsRow: {
        flexDirection: 'row',
        paddingLeft: 64, // Align with content (avatar 48px + gap 16px)
        paddingRight: spacing.sm,
        paddingBottom: spacing.sm,
        gap: spacing.sm,
        marginTop: -spacing.xs,
    },
    actionButton: {
        flex: 1,
        paddingVertical: 4,
    },
});
