import React, { useState, useMemo } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';

import { AppText, Icon, Button, Spinner, Modal, TextField, Avatar } from '@/design/components';
import { Header } from '@/design/components/header';
import { useTheme } from '@/design/theme';
import { spacing } from '@/design/tokens/spacing';
import { radius } from '@/design/tokens/radius';
import { fontSize, fontWeight } from '@/design/tokens/typography';
import { useSession } from '@/core/state/session';
import {
    useConvoQuery,
    useMuteConvoMutation,
    useLockConvoMutation,
    useEditGroupChatNameMutation,
    useRemoveGroupMembersMutation,
    useLeaveConvoMutation,
    useListConvoMembersQuery,
    useCreateConvo,
} from '../hooks/useConversations';
import { AddMembersDialog } from './AddMembersDialog';
import { InviteLinkDialog } from './InviteLinkDialog';
import { GroupAvatarStack } from './GroupAvatarStack';

interface GroupSettingsProps {
    convoId: string;
    onBackPress?: () => void;
}

export function GroupSettings({ convoId, onBackPress }: GroupSettingsProps) {
    const { t } = useTranslation();
    const theme = useTheme();
    const router = useRouter();
    const { session, agent } = useSession();
    const queryClient = useQueryClient();

    // Query convo details
    const { data: convo, isLoading, isError } = useConvoQuery(convoId);

    // Paginated members query (with convo.members as placeholder)
    const { data: memberListData } = useListConvoMembersQuery(convoId, convo?.members);

    // Mutations
    const muteMutation = useMuteConvoMutation();
    const lockMutation = useLockConvoMutation();
    const editNameMutation = useEditGroupChatNameMutation();
    const removeMemberMutation = useRemoveGroupMembersMutation();
    const leaveMutation = useLeaveConvoMutation();
    const createConvoMutation = useCreateConvo();

    // Local state for followed and blocked members
    const [followingMap, setFollowingMap] = useState<Record<string, boolean>>({});
    const [blockedMap, setBlockedMap] = useState<Record<string, boolean>>({});

    // Dialog/Modal Visibility states
    const [editNameVisible, setEditNameVisible] = useState(false);
    const [addMembersVisible, setAddMembersVisible] = useState(false);
    const [inviteLinkVisible, setInviteLinkVisible] = useState(false);

    // Edit Name Text state
    const [newName, setNewName] = useState('');

    const handleBlock = async (member: any) => {
        if (!agent || !session?.did) return;
        try {
            await agent.com.atproto.repo.createRecord({
                repo: session.did,
                collection: 'app.bsky.graph.block',
                record: {
                    subject: member.did,
                    createdAt: new Date().toISOString()
                }
            });
            setBlockedMap(prev => ({ ...prev, [member.did]: true }));
            Alert.alert(t('success') || 'Sucesso', t('messages.blockedSuccess') || 'Usuário bloqueado.');
            queryClient.invalidateQueries({ queryKey: ['messages', 'convo-details', convoId] });
        } catch (err: any) {
            Alert.alert(t('error') || 'Erro', err.message || 'Erro ao bloquear.');
        }
    };

    const handleUnblock = async (member: any) => {
        if (!agent || !session?.did) return;
        const blockUri = member.viewer?.blocking;
        if (!blockUri) return;
        try {
            const parts = blockUri.split('/');
            const rkey = parts[parts.length - 1];
            await agent.com.atproto.repo.deleteRecord({
                repo: session.did,
                collection: 'app.bsky.graph.block',
                rkey: rkey,
            });
            setBlockedMap(prev => ({ ...prev, [member.did]: false }));
            Alert.alert(t('success') || 'Sucesso', t('messages.unblockedSuccess') || 'Usuário desbloqueado.');
            queryClient.invalidateQueries({ queryKey: ['messages', 'convo-details', convoId] });
        } catch (err: any) {
            Alert.alert(t('error') || 'Erro', err.message || 'Erro ao desbloquear.');
        }
    };

    // Check ownership and admin privileges
    const isOwner = useMemo(() => {
        if (!convo || !session?.did) return false;
        const selfMember = convo.members.find((m: any) => m.did === session.did) as any;
        return selfMember?.role === 'owner';
    }, [convo, session]);

    // Active status calculations
    const isMuted = convo?.muted === true;
    const isLocked = (convo?.kind as any)?.joinRule === 'none' || (convo?.kind as any)?.locked === true;

    // Resolve group metadata
    const groupName = useMemo(() => {
        if (!convo) return '';
        return (convo.kind as any)?.name || t('messages.groupChat') || 'Group Chat';
    }, [convo, t]);

    const createdDateText = useMemo(() => {
        if (!convo) return '';
        const owner = convo.members.find((m: any) => m.role === 'owner') as any;
        const joinedDate = owner?.joinedAt ? new Date(owner.joinedAt) : new Date();
        const formattedDate = joinedDate.toLocaleDateString(undefined, {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
        });
        return t('messages.createdOn', { date: formattedDate }) || `Created ${formattedDate}`;
    }, [convo, t]);

    const handleMuteToggle = () => {
        muteMutation.mutate({ convoId, mute: !isMuted });
    };

    const handleLockToggle = () => {
        lockMutation.mutate({ convoId, lock: !isLocked });
    };

    const handleEditNameOpen = () => {
        setNewName(groupName);
        setEditNameVisible(true);
    };

    const handleSaveName = () => {
        if (!newName.trim()) return;
        editNameMutation.mutate(
            { convoId, name: newName.trim() },
            {
                onSuccess: () => {
                    setEditNameVisible(false);
                },
            }
        );
    };

    const handleLeaveGroup = () => {
        Alert.alert(
            t('messages.leave') || 'Leave',
            t('messages.leaveGroupConfirm') || 'Are you sure you want to leave this group chat?',
            [
                { text: t('cancel') || 'Cancel', style: 'cancel' },
                {
                    text: t('messages.leave') || 'Leave',
                    style: 'destructive',
                    onPress: () => {
                        leaveMutation.mutate(
                            { convoId },
                            {
                                onSuccess: () => {
                                    router.replace('/messages');
                                },
                            }
                        );
                    },
                },
            ]
        );
    };

    const handleReportGroup = () => {
        Alert.alert(
            t('report') || 'Denunciar',
            t('messages.reportGroupConfirm') || 'Deseja denunciar esta conversa em grupo?',
            [
                { text: t('cancel') || 'Cancelar', style: 'cancel' },
                {
                    text: t('report') || 'Denunciar',
                    style: 'destructive',
                    onPress: () => {
                        Alert.alert(t('success') || 'Sucesso', t('messages.reportSuccess') || 'Grupo denunciado com sucesso.');
                    },
                },
            ]
        );
    };

    const handleFollow = async (member: any) => {
        if (!agent) return;
        try {
            await agent.follow(member.did);
            setFollowingMap((prev) => ({ ...prev, [member.did]: true }));
            Alert.alert(
                t('success') || 'Sucesso',
                t('messages.followedSuccess', { name: member.displayName || member.handle }) ||
                    `Agora você segue ${member.displayName || member.handle}`
            );
        } catch (err: any) {
            Alert.alert(t('error') || 'Erro', err.message || 'Erro ao seguir.');
        }
    };

    const handleRemoveMember = (member: any) => {
        Alert.alert(
            t('messages.removeFromGroup') || 'Remove from group',
            t('messages.removeMemberConfirm', { name: member.displayName || member.handle }) ||
                `Are you sure you want to remove ${member.displayName || member.handle} from the group?`,
            [
                { text: t('cancel') || 'Cancel', style: 'cancel' },
                {
                    text: t('messages.removeFromGroup') || 'Remove',
                    style: 'destructive',
                    onPress: () => {
                        removeMemberMutation.mutate({ convoId, members: [member.did] });
                    },
                },
            ]
        );
    };

    const handleMemberActions = (member: any) => {
        const options: any[] = [
            {
                text: t('profile.view') || 'View profile',
                onPress: () => router.push(`/profile/${member.did}` as any),
            },
            {
                text: t('messages.messageMember') || 'Message',
                onPress: () => createConvoMutation.mutate({ otherUserDid: member.did }),
            },
        ];

        const isBlocked = member.viewer?.blocking || blockedMap[member.did];
        options.push({
            text: isBlocked ? (t('messages.unblock') || 'Unblock') : (t('messages.block') || 'Block'),
            style: 'destructive',
            onPress: () => {
                if (isBlocked) {
                    handleUnblock(member);
                } else {
                    Alert.alert(
                        t('messages.blockTitle') || 'Block user',
                        t('messages.blockConfirm', { name: member.displayName || member.handle }) ||
                            `Are you sure you want to block ${member.displayName || member.handle}?`,
                        [
                            { text: t('cancel') || 'Cancel', style: 'cancel' },
                            { text: t('messages.block') || 'Block', style: 'destructive', onPress: () => handleBlock(member) },
                        ]
                    );
                }
            },
        });

        if (isOwner) {
            options.push({
                text: t('messages.removeFromGroup') || 'Remove from group',
                style: 'destructive',
                onPress: () => handleRemoveMember(member),
            });
        }

        options.push({
            text: t('cancel') || 'Cancel',
            style: 'cancel',
        });

        Alert.alert(member.displayName || member.handle, undefined, options);
    };

    if (isLoading) {
        return (
            <View style={[styles.centered, { backgroundColor: theme.colors.background }]}>
                <Spinner size="large" />
            </View>
        );
    }

    if (isError || !convo) {
        return (
            <View style={[styles.centered, { backgroundColor: theme.colors.background }]}>
                <AppText style={{ color: theme.colors.textSecondary }}>
                    {t('messages.errorLoadingConvo') || 'Failed to load group details.'}
                </AppText>
            </View>
        );
    }

    const members = memberListData || convo.members || [];
    const groupAvatarUri = (convo.kind as any)?.avatar;

    return (
        <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
            <Header
                title={t('messages.groupSettings') || 'Configurações da conversa em grupo'}
                showBackButton
                borderBottom
                onBackPress={onBackPress}
            />

            <ScrollView contentContainerStyle={styles.scrollContent}>
                {/* Avatar stack or single group avatar */}
                <View style={styles.avatarSection}>
                    {groupAvatarUri ? (
                        <Avatar uri={groupAvatarUri} size={96} />
                    ) : (
                        <View style={styles.avatarStackContainer}>
                            <GroupAvatarStack avatars={members.map((m: any) => m.avatar)} size={96} />
                        </View>
                    )}

                    {isOwner ? (
                        <TouchableOpacity onPress={handleEditNameOpen} activeOpacity={0.7}>
                            <AppText variant="title" style={styles.groupNameText}>
                                {groupName}
                            </AppText>
                        </TouchableOpacity>
                    ) : (
                        <AppText variant="title" style={styles.groupNameText}>
                            {groupName}
                        </AppText>
                    )}
                    <AppText variant="bodyMuted" style={styles.createdDateText}>
                        {createdDateText}
                    </AppText>
                </View>

                {/* Quick actions buttons row */}
                <View style={styles.actionsRow}>
                    {/* Mute Button */}
                    <TouchableOpacity onPress={handleMuteToggle} style={styles.actionButton}>
                        <View style={[styles.actionIconCircle, { backgroundColor: theme.colors.surface }]}>
                            <Icon
                                name={isMuted ? 'alert-off' : 'alert'}
                                size={20}
                                color={isMuted ? theme.colors.primary : theme.colors.textPrimary}
                            />
                        </View>
                        <AppText variant="caption" style={styles.actionLabel}>
                            {isMuted ? (t('messages.unmute') || 'Unmute') : (t('messages.mute') || 'Mute')}
                        </AppText>
                    </TouchableOpacity>

                    {isOwner ? (
                        <>
                            {/* Edit Name Button (Only if owner) */}
                            <TouchableOpacity onPress={handleEditNameOpen} style={styles.actionButton}>
                                <View style={[styles.actionIconCircle, { backgroundColor: theme.colors.surface }]}>
                                    <Icon name="edit" size={20} color={theme.colors.textPrimary} />
                                </View>
                                <AppText variant="caption" style={styles.actionLabel}>
                                    {t('messages.editName') || 'Edit name'}
                                </AppText>
                            </TouchableOpacity>

                            {/* Invite Link Button */}
                            <TouchableOpacity onPress={() => setInviteLinkVisible(true)} style={styles.actionButton}>
                                <View style={[styles.actionIconCircle, { backgroundColor: theme.colors.surface }]}>
                                    <Icon name="link" size={20} color={theme.colors.textPrimary} />
                                </View>
                                <AppText variant="caption" style={styles.actionLabel}>
                                    {t('messages.inviteLink') || 'Invite link'}
                                </AppText>
                            </TouchableOpacity>

                            {/* Lock Button (Only if owner) */}
                            <TouchableOpacity onPress={handleLockToggle} style={styles.actionButton}>
                                <View style={[styles.actionIconCircle, { backgroundColor: theme.colors.surface }]}>
                                    <Icon
                                        name={isLocked ? 'lock-closed' : 'lock-open'}
                                        size={20}
                                        color={isLocked ? theme.colors.primary : theme.colors.textPrimary}
                                    />
                                </View>
                                <AppText variant="caption" style={styles.actionLabel}>
                                    {isLocked ? (t('messages.unlock') || 'Unlock') : (t('messages.lock') || 'Lock')}
                                </AppText>
                            </TouchableOpacity>
                        </>
                    ) : (
                        /* Report Button (If not owner - Image 2) */
                        <TouchableOpacity onPress={handleReportGroup} style={styles.actionButton}>
                            <View style={[styles.actionIconCircle, { backgroundColor: theme.colors.surface }]}>
                                <Icon name="flag" size={20} color={theme.colors.textPrimary} />
                            </View>
                            <AppText variant="caption" style={styles.actionLabel}>
                                {t('report') || 'Denunciar'}
                            </AppText>
                        </TouchableOpacity>
                    )}

                    {/* Leave Button */}
                    <TouchableOpacity onPress={handleLeaveGroup} style={styles.actionButton}>
                        <View style={[styles.actionIconCircle, { backgroundColor: theme.colors.surface }]}>
                            <Icon name="arrow-export-ltr" size={20} color={theme.colors.textPrimary} />
                        </View>
                        <AppText variant="caption" style={styles.actionLabel}>
                            {t('messages.leave') || 'Leave'}
                        </AppText>
                    </TouchableOpacity>
                </View>

                {/* Members list section */}
                <View style={styles.membersSection}>
                    <AppText variant="body" weight="bold" style={styles.sectionHeader}>
                        {t('messages.members') || 'Members'}{` ${members.length}/50`}
                    </AppText>

                    {/* Add members button */}
                    <TouchableOpacity
                        onPress={() => setAddMembersVisible(true)}
                        style={styles.addMembersRow}
                    >
                        <View style={[styles.plusCircle, { backgroundColor: theme.colors.surface }]}>
                            <Icon name="dismiss" size={20} color={theme.colors.textPrimary} style={{ transform: [{ rotate: '45deg' }] }} />
                        </View>
                        <AppText style={[styles.addMembersText, { color: theme.colors.textPrimary }]}>
                            {t('messages.addMembers') || 'Add members'}
                        </AppText>
                        <Icon name="chevron-right" size={20} color={theme.colors.textSecondary} />
                    </TouchableOpacity>

                    {/* Member Rows */}
                    {members.map((member: any) => {
                        const isSelf = member.did === session?.did;
                        const isMemberAdmin = member.role === 'owner';
                        const addedByDid = member.addedBy;
                        const adder = addedByDid ? members.find((m: any) => m.did === addedByDid) : null;
                        const adderName = adder ? (adder.displayName || adder.handle) : '';
                        const addedByText = adderName ? t('messages.addedBy', { name: adderName }) : '';

                        const isFollowed = member.viewer?.following || followingMap[member.did];

                        return (
                            <View
                                key={member.did}
                                style={styles.memberRow}
                            >
                                <Avatar uri={member.avatar} label={member.displayName || member.handle} size={40} />
                                <View style={styles.memberInfo}>
                                    <AppText style={[styles.memberName, { color: theme.colors.textPrimary }]} numberOfLines={1}>
                                        {member.displayName || member.handle}
                                    </AppText>
                                    <AppText variant="caption" style={{ color: theme.colors.textSecondary }} numberOfLines={1}>
                                        @{member.handle}
                                    </AppText>
                                    {!!addedByText && (
                                        <AppText variant="caption" style={{ color: theme.colors.textSecondary, fontSize: fontSize.xxs, marginTop: spacing.xxs }} numberOfLines={1}>
                                            {addedByText}
                                        </AppText>
                                    )}
                                </View>
                                <View style={styles.memberRight}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                                        {/* Follow Button */}
                                        {!isSelf && !isFollowed && !isMemberAdmin && (
                                            <TouchableOpacity onPress={() => handleFollow(member)} style={{ marginRight: spacing.xs }}>
                                                <AppText style={{ color: theme.colors.primary, fontWeight: fontWeight.semiBold, fontSize: fontSize.sm }}>
                                                    {t('follow') || 'Follow'}
                                                </AppText>
                                            </TouchableOpacity>
                                        )}

                                        {isSelf ? (
                                            /* "You" label for the current user */
                                            isMemberAdmin ? (
                                                <View style={[styles.adminBadge, { backgroundColor: theme.colors.surface }]}>
                                                    <AppText style={[styles.adminBadgeText, { color: theme.colors.textSecondary }]}>
                                                        {t('messages.admin') || 'Admin'}
                                                    </AppText>
                                                </View>
                                            ) : null
                                        ) : (
                                            /* For other members, always show the ellipsis menu */
                                            <TouchableOpacity onPress={() => handleMemberActions(member)} style={styles.moreButton}>
                                                {isMemberAdmin ? (
                                                    /* Admin badge that opens the actions menu */
                                                    <View style={[styles.adminBadge, { backgroundColor: theme.colors.surface }]}>
                                                        <AppText style={[styles.adminBadgeText, { color: theme.colors.textSecondary }]}>
                                                            {t('messages.admin') || 'Admin'}
                                                        </AppText>
                                                    </View>
                                                ) : (
                                                    <Icon name="more-horizontal" size={20} color={theme.colors.textSecondary} />
                                                )}
                                            </TouchableOpacity>
                                        )}
                                    </View>
                                </View>
                            </View>
                        );
                    })}
                </View>
            </ScrollView>

            {/* Edit Group Name Modal Dialog */}
            <Modal
                visible={editNameVisible}
                onDismiss={() => setEditNameVisible(false)}
                contentContainerStyle={styles.modalContent}
            >
                <View style={styles.modalHeader}>
                    <AppText variant="title">
                        {t('messages.editGroupNameTitle') || 'Edit Group Name'}
                    </AppText>
                    <TouchableOpacity onPress={() => setEditNameVisible(false)}>
                        <Icon name="dismiss" size={24} color={theme.colors.textPrimary} />
                    </TouchableOpacity>
                </View>

                <View style={styles.modalBody}>
                    <TextField
                        placeholder={t('messages.editGroupNamePlaceholder') || 'Group name'}
                        value={newName}
                        onChangeText={setNewName}
                        style={styles.textField}
                    />
                    <Button
                        label={t('save') || 'Save'}
                        variant="primary"
                        onPress={handleSaveName}
                        disabled={editNameMutation.isPending || !newName.trim()}
                        loading={editNameMutation.isPending}
                        style={styles.saveButton}
                    />
                </View>
            </Modal>

            {/* Add Group Members Dialog */}
            <AddMembersDialog
                visible={addMembersVisible}
                onDismiss={() => setAddMembersVisible(false)}
                convoId={convoId}
                existingMembers={members}
            />

            {/* Group Invite Link Dialog */}
            <InviteLinkDialog
                visible={inviteLinkVisible}
                onDismiss={() => setInviteLinkVisible(false)}
                convoId={convoId}
                convoDetails={convo}
                isOwner={isOwner}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    centered: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    scrollContent: {
        paddingBottom: spacing.xl,
        width: '100%',
        maxWidth: 600,
        alignSelf: 'center',
    },
    avatarSection: {
        alignItems: 'center',
        paddingVertical: spacing.lg,
    },
    avatarStackContainer: {
        width: 96,
        height: 96,
        position: 'relative',
        alignItems: 'center',
        justifyContent: 'center',
    },
    avatar1: {
        position: 'absolute',
        top: 8,
        left: 8,
        borderWidth: 3,
        borderRadius: 32,
    },
    avatar2: {
        position: 'absolute',
        bottom: 8,
        right: 8,
        borderWidth: 3,
        borderRadius: 32,
    },
    groupNameText: {
        marginTop: spacing.md,
        fontSize: fontSize.lg,
        fontWeight: fontWeight.bold,
        textAlign: 'center',
    },
    createdDateText: {
        marginTop: spacing.xs,
        fontSize: fontSize.sm,
        textAlign: 'center',
    },
    actionsRow: {
        flexDirection: 'row',
        justifyContent: 'center',
        gap: spacing.md,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.md,
    },
    actionButton: {
        alignItems: 'center',
        width: 65,
    },
    actionIconCircle: {
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: spacing.xs,
    },
    actionLabel: {
        fontSize: fontSize.xxs,
        textAlign: 'center',
    },
    membersSection: {
        marginTop: spacing.md,
        paddingHorizontal: spacing.md,
    },
    sectionHeader: {
        fontSize: fontSize.md,
        marginBottom: spacing.sm,
    },
    addMembersRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: spacing.md,
    },
    plusCircle: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: spacing.md,
    },
    addMembersText: {
        flex: 1,
        fontSize: fontSize.md,
        fontWeight: fontWeight.semiBold,
    },
    memberRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: spacing.sm,
    },
    memberInfo: {
        flex: 1,
        marginLeft: spacing.md,
        justifyContent: 'center',
    },
    memberName: {
        fontSize: fontSize.md,
        fontWeight: fontWeight.semiBold,
        marginBottom: 2,
    },
    memberRight: {
        marginLeft: spacing.md,
        justifyContent: 'center',
        alignItems: 'flex-end',
    },
    adminBadge: {
        paddingHorizontal: spacing.sm,
        paddingVertical: spacing.xxs,
        borderRadius: radius.sm,
    },
    adminBadgeText: {
        fontSize: fontSize.xxs,
        fontWeight: fontWeight.bold,
    },
    moreButton: {
        padding: spacing.xs,
    },
    modalContent: {
        width: '90%',
        maxWidth: 400,
        padding: spacing.md,
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: spacing.md,
    },
    modalBody: {
        width: '100%',
    },
    textField: {
        width: '100%',
        marginBottom: spacing.md,
    },
    saveButton: {
        width: '100%',
        paddingVertical: spacing.sm,
    },
});
