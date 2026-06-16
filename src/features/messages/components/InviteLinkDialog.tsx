import React, { useState } from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useTranslation } from 'react-i18next';

import { Modal, AppText, Icon, Button, Spinner, TextField } from '@/design/components';
import { useTheme } from '@/design/theme';
import { spacing } from '@/design/tokens/spacing';
import { useCreateJoinLinkMutation, useDisableJoinLinkMutation } from '../hooks/useConversations';
import { BASE_URL } from '@/core/config';

interface InviteLinkDialogProps {
    visible: boolean;
    onDismiss: () => void;
    convoId: string;
    convoDetails: any;
    isOwner: boolean;
}

export function InviteLinkDialog({ visible, onDismiss, convoId, convoDetails, isOwner }: InviteLinkDialogProps) {
    const { t } = useTranslation();
    const theme = useTheme();
    const [copied, setCopied] = useState(false);

    const createJoinLinkMutation = useCreateJoinLinkMutation();
    const disableJoinLinkMutation = useDisableJoinLinkMutation();

    const joinLink = convoDetails?.kind?.joinLink;
    const isLinkActive = joinLink && joinLink.enabledStatus === 'enabled';
    const inviteLinkUrl = isLinkActive ? `${BASE_URL}/messages/join/${joinLink.code}` : '';

    const handleCreateLink = () => {
        createJoinLinkMutation.mutate({
            convoId,
            joinRule: 'anyone',
            requireApproval: true,
        });
    };

    const handleDisableLink = () => {
        disableJoinLinkMutation.mutate({ convoId });
    };

    const handleCopyLink = async () => {
        if (!inviteLinkUrl) return;
        await Clipboard.setStringAsync(inviteLinkUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <Modal
            visible={visible}
            onDismiss={onDismiss}
            contentContainerStyle={styles.modalContent}
        >
            <View style={styles.header}>
                <AppText variant="title">
                    {t('messages.inviteLinkTitle') || 'Group Invite Link'}
                </AppText>
                <TouchableOpacity onPress={onDismiss}>
                    <Icon name="dismiss" size={24} color={theme.colors.textPrimary} />
                </TouchableOpacity>
            </View>

            <View style={styles.content}>
                <Icon
                    name={isLinkActive ? 'link' : 'link-dismiss'}
                    size={48}
                    color={isLinkActive ? theme.colors.primary : theme.colors.textSecondary}
                    style={styles.icon}
                />

                <AppText variant="bodyMuted" style={styles.description}>
                    {t('messages.inviteLinkDescription') ||
                        'Anyone with this link will be able to see the group info and request to join.'}
                </AppText>

                {isLinkActive ? (
                    <View style={styles.activeContainer}>
                        <TextField
                            value={inviteLinkUrl}
                            editable={false}
                            style={styles.linkField}
                        />

                        <View style={styles.buttonRow}>
                            <Button
                                label={copied ? (t('messages.linkCopied') || 'Copied!') : (t('messages.copyLink') || 'Copy Link')}
                                variant="primary"
                                onPress={handleCopyLink}
                                style={styles.actionButton}
                            />

                            {isOwner && (
                                <Button
                                    label={t('messages.disableLink') || 'Disable Link'}
                                    variant="outline"
                                    onPress={handleDisableLink}
                                    style={styles.actionButton}
                                    loading={disableJoinLinkMutation.isPending}
                                    textColor={theme.colors.error}
                                />
                            )}
                        </View>
                    </View>
                ) : (
                    <View style={styles.inactiveContainer}>
                        {isOwner ? (
                            <Button
                                label={t('messages.generateLink') || 'Generate Link'}
                                variant="primary"
                                onPress={handleCreateLink}
                                loading={createJoinLinkMutation.isPending}
                                style={styles.generateButton}
                            />
                        ) : (
                            <AppText variant="bodyMuted" style={{ textAlign: 'center', marginTop: spacing.md }}>
                                {t('messages.inviteLinkDisabled') || 'Invite link is disabled by admin.'}
                            </AppText>
                        )}
                    </View>
                )}
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    modalContent: {
        width: '90%',
        maxWidth: 400,
        padding: spacing.md,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: spacing.md,
    },
    content: {
        alignItems: 'center',
    },
    icon: {
        marginBottom: spacing.md,
    },
    description: {
        textAlign: 'center',
        marginBottom: spacing.lg,
        paddingHorizontal: spacing.sm,
    },
    activeContainer: {
        width: '100%',
        alignItems: 'center',
    },
    linkField: {
        width: '100%',
        marginBottom: spacing.md,
    },
    buttonRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        width: '100%',
        gap: spacing.sm,
    },
    actionButton: {
        flex: 1,
        paddingVertical: spacing.xs,
    },
    inactiveContainer: {
        width: '100%',
    },
    generateButton: {
        width: '100%',
        paddingVertical: spacing.sm,
    },
});
