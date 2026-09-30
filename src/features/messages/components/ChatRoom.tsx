import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    Alert,
    KeyboardAvoidingView,
    Platform,
    StyleSheet,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';

import { FlashList } from '@shopify/flash-list';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLayout } from '@/core/contexts/LayoutContext';
import { useSession } from '@/core/state/session';
import { isSameDay } from '@/core/utils/format';

import { ProfileDetailsPanel } from '@/features/profile/screens/ProfileDetailsPanel';

import {
    AppText,
    Avatar,
    Button,
    EmojiPickerPopover,
    Header,
    Icon,
    Menu,
    MenuItem,
    Spinner,
} from '@/design/components';
import { useTheme } from '@/design/theme';
import { radius } from '@/design/tokens/radius';
import { spacing } from '@/design/tokens/spacing';
import { fontSize, fontWeight, lineHeight } from '@/design/tokens/typography';

import {
    useAcceptConvoMutation,
    useConvoQuery,
    useLeaveConvoMutation,
    useMarkConvoRead,
    useMuteConvoMutation,
} from '../hooks/useConversations';
import { useConvoMessagesQuery, useSendMessageMutation } from '../hooks/useConvoMessages';
import { AddMembersDialog } from './AddMembersDialog';
import { ChatDateDivider } from './ChatDateDivider';
import { GroupAvatarStack } from './GroupAvatarStack';
import { GroupSettings } from './GroupSettings';
import { InviteLinkDialog } from './InviteLinkDialog';
import { MessageBubble } from './MessageBubble';

interface ChatRoomProps {
    convoId: string;
}

export function ChatRoom({ convoId }: ChatRoomProps) {
    const { t } = useTranslation();
    const theme = useTheme();
    const fontScaleMultiplier = theme.fontScaleMultiplier ?? 1;
    const scaledFontSize = Math.round(fontSize.smPlus * fontScaleMultiplier);
    const router = useRouter();
    const { viewProfile, showSettings } = useLocalSearchParams<{ viewProfile?: string; showSettings?: string }>();
    const { layoutMode, setDetailContent, setShowDetailsPanel } = useLayout();
    const insets = useSafeAreaInsets();
    const { agent, session } = useSession();
    const [inputText, setInputText] = useState('');
    const [replyingToMessage, setReplyingToMessage] = useState<any>(null);
    const [showEmojiBar, setShowEmojiBar] = useState(false);
    const [emojiPickerVisible, setEmojiPickerVisible] = useState(false);
    const [menuVisible, setMenuVisible] = useState(false);

    // Fonte única de verdade para metadados da convo (cache compartilhado com
    // GroupSettings via ['messages','convo-details',id]; antes era fetch local
    // que nunca atualizava — rename de outro membro não refletia no header).
    const { data: convoDetails, isLoading: isLoadingDetails } = useConvoQuery(convoId || undefined);

    // Dialog state
    const [addMembersVisible, setAddMembersVisible] = useState(false);
    const [inviteLinkVisible, setInviteLinkVisible] = useState(false);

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
    const muteConvo = useMuteConvoMutation();

    const { data: detailedProfile } = useQuery({
        queryKey: ['profile', viewProfile],
        queryFn: async () => {
            if (!agent || !viewProfile) return null;
            const { data } = await agent.getProfile({ actor: viewProfile });
            return data;
        },
        enabled: !!agent && !!viewProfile,
    });

    const handleCloseSidePanel = useCallback(() => {
        if (layoutMode === 'desktop' || layoutMode === 'wide') {
            router.setParams({ viewProfile: undefined, showSettings: undefined });
        } else {
            router.push(`/messages/${convoId}` as any);
        }
    }, [layoutMode, convoId, router]);

    // Sync chat room sub-panels with global layout Column 3 in wide mode
    useEffect(() => {
        if (layoutMode === 'wide') {
            if (viewProfile && detailedProfile) {
                setDetailContent(
                    <ProfileDetailsPanel
                        profile={detailedProfile as any}
                        isVisible={true}
                        onClose={handleCloseSidePanel}
                    />
                );
                setShowDetailsPanel(true);
            } else if (showSettings === 'true') {
                setDetailContent(
                    <GroupSettings convoId={convoId} onBackPress={handleCloseSidePanel} />
                );
                setShowDetailsPanel(true);
            } else {
                setDetailContent(null);
                setShowDetailsPanel(false);
            }
        } else {
            setDetailContent(null);
        }

        return () => {
            setDetailContent(null);
        };
    }, [layoutMode, viewProfile, detailedProfile, showSettings, convoId, handleCloseSidePanel, setDetailContent, setShowDetailsPanel]);

    // Mark conversation as read on load / mount (only if accepted)
    // + quando chegam mensagens novas com o thread aberto (sync injeta no cache)
    const latestIncomingId = useMemo(() => {
        if (!data) return null;
        const all = data.pages.flatMap((p) => p.messages) as any[];
        const incoming = all.find((m) => m?.sender?.did && m.sender.did !== session?.did);
        return (incoming as any)?.id ?? null;
    }, [data, session?.did]);
    const lastMarkedRef = React.useRef<string | null>(null);
    useEffect(() => {
        if (!convoId || convoDetails?.status === 'request') return;
        if (!convoDetails) return;
        // Evita markRead repetido para o mesmo estado
        const key = `${convoId}:${latestIncomingId ?? 'open'}`;
        if (lastMarkedRef.current === key) return;
        lastMarkedRef.current = key;
        markRead.mutate({ convoId });
    }, [convoId, convoDetails, latestIncomingId, markRead]);

    // Extract other member's info
    const otherMember = useMemo(() => {
        if (!convoDetails || !session?.did) return null;
        return convoDetails.members.find((m: any) => m.did !== session.did);
    }, [convoDetails, session]);

    const membersMap = useMemo(() => {
        const map = new Map<string, any>();
        convoDetails?.members?.forEach((m: any) => {
            map.set(m.did, m);
        });
        return map;
    }, [convoDetails?.members]);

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
    const messages = useMemo(() => {
        if (!data) return [];
        const rawMessages = data.pages.flatMap((page) => page.messages);

        const items: any[] = [];
        for (let i = 0; i < rawMessages.length; i++) {
            const currentMsg = rawMessages[i] as any;

            // Add the message itself
            items.push(currentMsg);

            // Determine if we need to insert a divider below this message (which appears above it in the inverted UI)
            const nextMsg = rawMessages[i + 1] as any;
            const currentIsSystem = currentMsg.$type === 'chat.bsky.convo.defs#systemMessageView';
            const nextIsSystem = nextMsg?.$type === 'chat.bsky.convo.defs#systemMessageView';

            let shouldAddDivider = false;
            if (!nextMsg) {
                // Oldest message in the thread. Insert a divider.
                shouldAddDivider = true;
            } else if (!isSameDay(currentMsg.sentAt, nextMsg.sentAt)) {
                // Different calendar days.
                shouldAddDivider = true;
            } else if (!currentIsSystem && nextIsSystem) {
                // Standard message followed by an older system message.
                shouldAddDivider = true;
            } else {
                // Time difference greater than 30 minutes.
                const currentMs = new Date(currentMsg.sentAt).getTime();
                const nextMs = new Date(nextMsg.sentAt).getTime();
                if (currentMs - nextMs > 30 * 60 * 1000) {
                    shouldAddDivider = true;
                }
            }

            if (shouldAddDivider) {
                items.push({
                    id: `divider-${currentMsg.id}`,
                    sentAt: currentMsg.sentAt,
                    isDivider: true,
                });
            }
        }
        return items;
    }, [data]);

    const handleSend = () => {
        if (!inputText.trim()) return;
        const text = inputText.trim();
        setInputText('');
        const replyTo = replyingToMessage?.id;
        setReplyingToMessage(null);

        sendMessage.mutate({ convoId, text, replyTo });
        
        // Optimistically mark as read
        markRead.mutate({ convoId });
    };

    const handleInsertEmoji = (emoji: string) => {
        setInputText((prev) => prev + emoji);
    };

    const handleAccept = () => {
        // Sem setState local: useAcceptConvoMutation invalida convo-details +
        // lista/requests, o header atualiza via cache (fonte única).
        acceptMutation.mutate({ convoId });
    };

    const handleIgnore = () => {
        leaveMutation.mutate({ convoId }, {
            onSuccess: () => {
                router.back();
            }
        });
    };

    // Adder details for request banner
    const adderInfo = useMemo(() => {
        if (!convoDetails || !session?.did) return null;
        const selfMember = convoDetails.members.find((m: any) => m.did === session.did) as any;
        const addedByDid = selfMember?.addedBy;
        if (!addedByDid) return null;
        return convoDetails.members.find((m: any) => m.did === addedByDid);
    }, [convoDetails, session]);

    const adderName = useMemo(() => {
        if (!adderInfo) return '';
        return adderInfo.displayName || adderInfo.handle;
    }, [adderInfo]);

    const followsUserText = useMemo(() => {
        if (!adderInfo) return '';
        const followsSelf = adderInfo.viewer?.followedBy;
        return followsSelf ? t('messages.followedBy') : '';
    }, [adderInfo, t]);

    const handleViewProfile = () => {
        setMenuVisible(false);
        if (otherMember) {
            if (layoutMode === 'desktop' || layoutMode === 'wide') {
                router.push(`/messages/${convoId}?viewProfile=${otherMember.did}` as any);
            } else {
                router.push(`/profile/${otherMember.did}/details` as any);
            }
        }
    };

    const handleToggleMute = () => {
        setMenuVisible(false);
        if (convoDetails) {
            muteConvo.mutate({ convoId, mute: !convoDetails.muted });
        }
    };

    const handleDeleteConvo = () => {
        setMenuVisible(false);
        Alert.alert(
            t('messages.deleteTitle') || 'Delete Conversation',
            t('messages.deleteConfirmDescription') || 'Are you sure you want to delete this conversation?',
            [
                { text: t('common.cancel') || 'Cancel', style: 'cancel' },
                {
                    text: t('common.delete') || 'Delete',
                    style: 'destructive',
                    onPress: () => {
                        leaveMutation.mutate({ convoId }, {
                            onSuccess: () => {
                                router.back();
                            }
                        });
                    }
                }
            ]
        );
    };

    const handleOpenSettings = () => {
        if (layoutMode === 'desktop' || layoutMode === 'wide') {
            router.setParams({ showSettings: 'true' });
        } else {
            router.push(`/messages/${convoId}/settings` as any);
        }
    };

    const handleBlockOrReport = () => {
        if (!adderInfo) return;
        Alert.alert(
            t('messages.blockOrReport') || 'Bloquear ou denunciar',
            t('messages.blockConfirm', { name: adderName }) || `Deseja bloquear ou denunciar ${adderName}?`,
            [
                { text: t('cancel') || 'Cancelar', style: 'cancel' },
                {
                    text: t('messages.block') || 'Bloquear',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            if (!agent || !session?.did) return;
                            await agent.com.atproto.repo.createRecord({
                                repo: session.did,
                                collection: 'app.bsky.graph.block',
                                record: {
                                    subject: adderInfo.did,
                                    createdAt: new Date().toISOString()
                                }
                            });
                            Alert.alert(t('success') || 'Sucesso', t('messages.blockedSuccess') || 'Usuário bloqueado.');
                            router.back();
                        } catch (err: any) {
                            Alert.alert(t('error') || 'Erro', err.message || 'Erro ao bloquear.');
                        }
                    }
                }
            ]
        );
    };

    const renderListHeader = () => {
        if (!isGroup) return null;

        // Count other members
        const otherMembers = convoDetails?.members?.filter((m: any) => m.did !== session?.did) || [];
        const firstTwoNames = otherMembers.slice(0, 2).map((m: any) => m.displayName || m.handle);
        const remainingCount = otherMembers.length - 2;

        let description = '';
        if (otherMembers.length > 0) {
            if (remainingCount > 0) {
                description = t('messages.newChatWithMore', {
                    names: firstTwoNames.join(', '),
                    count: remainingCount,
                }) || `New chat with ${firstTwoNames.join(', ')}, and ${remainingCount} more.`;
            } else {
                description = t('messages.newChatWith', {
                    names: firstTwoNames.join(', '),
                }) || `New chat with ${firstTwoNames.join(', ')}.`;
            }
        }

        const avatars = convoDetails?.members?.map((m: any) => m.avatar) || [];

        return (
            <View style={styles.listHeader}>
                <View style={styles.headerAvatarWrapper}>
                    <GroupAvatarStack avatars={avatars} size={80} />
                </View>

                <AppText variant="title" style={[styles.headerTitle, { color: theme.colors.textPrimary }]}>
                    {groupName}
                </AppText>

                <AppText variant="captionMuted" style={styles.headerDescription}>
                    {description}
                </AppText>

                {/* Buttons: Add people & Invite link (Only if accepted!) */}
                {convoDetails?.status !== 'request' && (
                    <View style={styles.headerButtonsRow}>
                        <Button
                            label={t('messages.addMembers') || 'Add people'}
                            onPress={() => setAddMembersVisible(true)}
                            variant="secondary"
                            size="sm"
                            icon="people"
                            style={styles.headerButton}
                        />
                        <Button
                            label={t('messages.inviteLink') || 'Invite link'}
                            onPress={() => setInviteLinkVisible(true)}
                            variant="secondary"
                            size="sm"
                            icon="link"
                            style={styles.headerButton}
                        />
                    </View>
                )}
            </View>
        );
    };

    const renderListFooter = () => {
        return (
            <View style={{ transform: [{ scaleY: -1 }] }}>
                {isFetchingNextPage && (
                    <View style={styles.footerLoader}>
                        <Spinner size="small" />
                    </View>
                )}
                {!hasNextPage && renderListHeader()}
            </View>
        );
    };

    const renderItem = useCallback(({ item }: { item: any }) => {
        const chatItem = item as any;
        if (chatItem.isDivider) {
            return <ChatDateDivider date={chatItem.sentAt} />;
        }
        const senderProfile = membersMap.get(chatItem.sender?.did);
        return (
            <MessageBubble
                message={chatItem}
                convoId={convoId}
                isGroup={isGroup}
                senderProfile={senderProfile}
                convoDetails={convoDetails}
                onReply={setReplyingToMessage}
            />
        );
    }, [membersMap, convoId, isGroup, convoDetails, setReplyingToMessage]);

    if ((isLoading || isLoadingDetails) && !convoDetails) {
        return (
            <View style={styles.centerContainer}>
                <Spinner size="large" />
            </View>
        );
    }

    const chatRoomView = (
        <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={[styles.container, { backgroundColor: theme.colors.background }]}
        >
            {/* Header */}
            <View style={{ paddingTop: insets.top }}>
                <Header
                    showBackButton
                    borderBottom
                    leftContent={isGroup && convoDetails?.members ? (
                        <View style={{ paddingLeft: theme.spacing.xs }}>
                            <GroupAvatarStack avatars={convoDetails.members.map((m: any) => m.avatar)} size={36} />
                        </View>
                    ) : otherMember ? (
                        <View style={{ paddingLeft: theme.spacing.xs }}>
                            <Avatar uri={otherMember.avatar} label={otherMember.displayName || otherMember.handle} size={36} />
                        </View>
                    ) : isGroup ? (
                        <View style={{ paddingLeft: theme.spacing.xs }}>
                            <Avatar uri={groupAvatar} label={groupName} size={36} />
                        </View>
                    ) : null}
                    title={isGroup ? groupName : otherMember ? (otherMember.displayName || otherMember.handle) : ''}
                    subtitle={undefined}
                    rightActions={isGroup ? [
                        {
                            icon: 'more-horizontal',
                            onPress: handleOpenSettings,
                            accessibilityLabel: t('messages.groupSettings') || 'Group Settings',
                        }
                    ] : []}
                    rightContent={isGroup ? null : (
                        <Menu
                            visible={menuVisible}
                            onDismiss={() => setMenuVisible(false)}
                            anchor={
                                <TouchableOpacity
                                    onPress={() => setMenuVisible(true)}
                                    style={{
                                        padding: theme.spacing.sm,
                                        cursor: 'pointer' as any,
                                    }}
                                    accessibilityLabel={t('common.more') || 'More options'}
                                    accessibilityRole="button"
                                >
                                    <Icon name="more-horizontal" size="xl" color={theme.colors.textPrimary} style={{ pointerEvents: 'none' } as any} />
                                </TouchableOpacity>
                            }
                        >
                            <MenuItem
                                title={t('messages.viewProfile') || 'View Profile'}
                                onPress={handleViewProfile}
                                leadingIcon="account"
                            />
                            <MenuItem
                                title={convoDetails?.muted ? (t('messages.unmute') || 'Unmute') : (t('messages.mute') || 'Mute')}
                                onPress={handleToggleMute}
                                leadingIcon={convoDetails?.muted ? 'alert' : 'alert-off'}
                            />
                            <MenuItem
                                title={t('messages.deleteTitle') || 'Delete Conversation'}
                                onPress={handleDeleteConvo}
                                leadingIcon="link-dismiss"
                            />
                        </Menu>
                    )}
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
                    renderItem={renderItem}
                    getItemType={(item) => {
                        return (item as any).isDivider ? 'divider' : 'message';
                    }}
                    ListFooterComponent={renderListFooter}
                    ListHeaderComponent={null}
                />
            </View>

            {/* Input Bar or Request Banner */}
            {convoDetails?.status === 'request' ? (
                isGroup ? (
                    // Specialized Group Request Banner (Image 1)
                    <View
                        style={[
                            styles.groupBannerContainer,
                            {
                                borderTopColor: theme.colors.border,
                                paddingBottom: insets.bottom > 0 ? insets.bottom + spacing.sm : spacing.md,
                                backgroundColor: theme.colors.surface,
                            },
                        ]}
                    >
                        {adderInfo && (
                            <View style={styles.adderRow}>
                                <Avatar uri={adderInfo.avatar} label={adderName} size={40} />
                                <View style={styles.adderInfo}>
                                    <AppText style={[styles.adderTitle, { color: theme.colors.textPrimary }]} numberOfLines={1}>
                                        {t('messages.userAddedYou', { name: adderName }) || `${adderName} adicionou você`}
                                    </AppText>
                                    <AppText variant="caption" style={{ color: theme.colors.textSecondary }} numberOfLines={1}>
                                        @{adderInfo.handle}
                                    </AppText>
                                    {!!followsUserText && (
                                        <View style={styles.followsContainer}>
                                            <AppText variant="caption" style={{ color: theme.colors.textSecondary }}>
                                                • {followsUserText}
                                            </AppText>
                                        </View>
                                    )}
                                </View>
                            </View>
                        )}

                        <View style={styles.groupBannerActionsRow}>
                            <Button
                                label={t('messages.blockOrReport') || 'Bloquear ou denunciar'}
                                onPress={handleBlockOrReport}
                                variant="danger"
                                icon="flag"
                                style={{ flex: 1 }}
                            />
                            <Button
                                label={t('messages.leave') || 'Sair'}
                                onPress={handleIgnore}
                                variant="outline"
                                icon="arrow-export-ltr"
                                style={{ flex: 1 }}
                                disabled={leaveMutation.isPending || acceptMutation.isPending}
                                loading={leaveMutation.isPending}
                            />
                        </View>

                        <Button
                            label={t('messages.accept') || 'Aceitar'}
                            onPress={handleAccept}
                            variant="primary"
                            icon="checkmark"
                            style={styles.fullWidthAcceptBtn}
                            disabled={leaveMutation.isPending || acceptMutation.isPending}
                            loading={acceptMutation.isPending}
                        />
                    </View>
                ) : (
                    // Standard Direct Message Request Banner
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
                )
            ) : (
                <View
                    style={[
                        styles.inputAreaWrapper,
                        {
                            borderTopColor: theme.colors.border,
                            borderTopWidth: 0.5,
                            paddingBottom: insets.bottom > 0 ? insets.bottom : spacing.xs,
                            backgroundColor: theme.colors.background,
                        },
                    ]}
                >
                    {/* Reply Active Bar */}
                    {replyingToMessage && (
                        <View style={[
                            styles.replyActiveContainer,
                            {
                                backgroundColor: theme.colors.surfaceVariant,
                                borderLeftColor: theme.colors.primary,
                            }
                        ]}>
                            <View style={styles.replyActiveContent}>
                                <AppText style={[styles.replyActiveTitle, { color: theme.colors.primary }]} numberOfLines={1}>
                                    {t('messages.replyingTo', {
                                        name: replyingToMessage.sender?.did === session?.did
                                            ? t('messages.you') || 'You'
                                            : convoDetails?.members?.find((m: any) => m.did === replyingToMessage.sender?.did)?.displayName || replyingToMessage.sender?.did
                                    }) || `Replying to ${replyingToMessage.sender?.did === session?.did ? 'You' : ''}`}
                                </AppText>
                                <AppText style={[styles.replyActiveText, { color: theme.colors.textSecondary }]} numberOfLines={1}>
                                    {replyingToMessage.text}
                                </AppText>
                            </View>
                            <TouchableOpacity onPress={() => setReplyingToMessage(null)} style={styles.replyActiveClose}>
                                <Icon name="dismiss" size={18} color={theme.colors.textSecondary} />
                            </TouchableOpacity>
                        </View>
                    )}

                    {/* Emoji Helper Row */}
                    {showEmojiBar && (
                        <View style={[styles.emojiHelperRow, { borderBottomColor: theme.colors.border }]}>
                            {['👍', '❤️', '😂', '😮', '😢', '🙏', '🎉', '🔥', '👀', '💯'].map((emoji) => (
                                <TouchableOpacity
                                    key={emoji}
                                    onPress={() => handleInsertEmoji(emoji)}
                                    style={styles.emojiHelperButton}
                                >
                                    <AppText style={styles.emojiHelperText}>{emoji}</AppText>
                                </TouchableOpacity>
                            ))}
                        </View>
                    )}

                    <View style={styles.inputBar}>
                        <View
                            style={[
                                styles.inputContainer,
                                {
                                    backgroundColor: theme.colors.surfaceVariant,
                                },
                            ]}
                        >
                            <EmojiPickerPopover
                                visible={emojiPickerVisible}
                                onDismiss={() => setEmojiPickerVisible(false)}
                                onEmojiSelect={handleInsertEmoji}
                                anchor={
                                    <TouchableOpacity
                                        onPress={() => setEmojiPickerVisible(true)}
                                        onLongPress={() => setShowEmojiBar(!showEmojiBar)}
                                        style={styles.iconButton}
                                        accessibilityLabel="Emoji"
                                        accessibilityRole="button"
                                    >
                                        <Icon name="emoji" size={24} color={emojiPickerVisible ? theme.colors.primary : theme.colors.textSecondary} />
                                    </TouchableOpacity>
                                }
                            />

                            <TextInput
                                value={inputText}
                                onChangeText={setInputText}
                                placeholder={t('messages.typePlaceholder') || 'Type a message...'}
                                style={[
                                    styles.textInput,
                                    {
                                        color: theme.colors.textPrimary,
                                        fontSize: scaledFontSize,
                                    },
                                ]}
                                multiline
                                allowFontScaling={false}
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
                </View>
            )}

            {/* Modals for add members / invite links */}
            {convoDetails && (
                <>
                    <AddMembersDialog
                        visible={addMembersVisible}
                        onDismiss={() => setAddMembersVisible(false)}
                        convoId={convoId}
                        existingMembers={convoDetails.members}
                    />
                    <InviteLinkDialog
                        visible={inviteLinkVisible}
                        onDismiss={() => setInviteLinkVisible(false)}
                        convoId={convoId}
                        convoDetails={convoDetails}
                        isOwner={isGroup && (convoDetails.members.find((m) => (m as any).did === session?.did) as any)?.role === 'owner'}
                    />
                </>
            )}
        </KeyboardAvoidingView>
    );

    const isDesktop = layoutMode === 'desktop' || layoutMode === 'tablet';
    const showSidePanel = isDesktop && (!!viewProfile || showSettings === 'true');

    if (showSidePanel) {
        return (
            <View style={{ flex: 1, flexDirection: 'row', height: '100%' }}>
                <View style={{ flex: 1 }}>
                    {chatRoomView}
                </View>
                {viewProfile && detailedProfile && (
                    <ProfileDetailsPanel
                        profile={detailedProfile as any}
                        isVisible={true}
                        onClose={handleCloseSidePanel}
                    />
                )}
                {showSettings === 'true' && (
                    <View style={{ width: 380, borderLeftWidth: 1, borderLeftColor: theme.colors.border }}>
                        <GroupSettings convoId={convoId} onBackPress={handleCloseSidePanel} />
                    </View>
                )}
            </View>
        );
    }

    return chatRoomView;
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
    listHeader: {
        alignItems: 'center',
        paddingVertical: spacing.lg,
        paddingHorizontal: spacing.md,
    },
    headerAvatarWrapper: {
        marginBottom: spacing.md,
    },
    headerTitle: {
        fontSize: fontSize.lg,
        fontWeight: fontWeight.bold,
        textAlign: 'center',
        marginBottom: spacing.xs,
    },
    headerDescription: {
        fontSize: fontSize.sm,
        textAlign: 'center',
        marginBottom: spacing.md,
        paddingHorizontal: spacing.sm,
    },
    headerButtonsRow: {
        flexDirection: 'row',
        gap: spacing.sm,
        justifyContent: 'center',
        alignSelf: 'center',
    },
    headerButton: {},
    groupBannerContainer: {
        paddingHorizontal: spacing.md,
        paddingTop: spacing.md,
        borderTopWidth: 1,
    },
    adderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: spacing.md,
    },
    adderInfo: {
        flex: 1,
        marginLeft: spacing.md,
    },
    adderTitle: {
        fontSize: fontSize.md,
        fontWeight: fontWeight.bold,
        marginBottom: 2,
    },
    followsContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: spacing.xxs,
    },
    groupBannerActionsRow: {
        flexDirection: 'row',
        gap: spacing.sm,
        marginBottom: spacing.sm,
    },
    fullWidthAcceptBtn: {
        width: '100%',
    },
    inputAreaWrapper: {
        flexDirection: 'column',
    },
    replyActiveContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.xs,
        borderLeftWidth: 3,
        justifyContent: 'space-between',
    },
    replyActiveContent: {
        flex: 1,
        marginRight: spacing.sm,
    },
    replyActiveTitle: {
        fontSize: fontSize.xs,
        fontWeight: fontWeight.bold,
        marginBottom: 2,
    },
    replyActiveText: {
        fontSize: fontSize.xs,
    },
    replyActiveClose: {
        padding: spacing.xxs,
    },
    emojiHelperRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        paddingHorizontal: spacing.sm,
        paddingVertical: spacing.xs,
        borderBottomWidth: 0.5,
        gap: spacing.xs,
    },
    emojiHelperButton: {
        padding: spacing.xs,
        justifyContent: 'center',
        alignItems: 'center',
    },
    emojiHelperText: {
        fontSize: fontSize.mdPlus,
    },
});
