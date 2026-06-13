import React from 'react';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/design/theme';
import { useSession } from '@/core/state/session';
import { formatRelativeTime } from '@/core/utils/format';
import { InboxProfileRow } from '@/features/inbox/InboxProfileRow';
import { ConvoItemProps } from '../types';

export function ConvoItem({ convo, isActive, onPress }: ConvoItemProps) {
    const { t } = useTranslation();
    const theme = useTheme();
    const { session } = useSession();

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
        const prefix = isGroup && lastMsg.sender?.did !== session?.did
            ? `${(lastMsg.sender as any)?.displayName || (lastMsg.sender as any)?.handle || ''}: `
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

    return (
        <InboxProfileRow
            profile={profileToShow as any}
            onPress={onPress}
            isActive={isActive}
            isUnread={unread}
            subtitle={getLastMessagePreview()}
            time={lastMessageTime}
            subtitleIcon={isGroup ? 'people' : undefined}
        />
    );
}
