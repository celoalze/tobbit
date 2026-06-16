import React, { useMemo } from 'react';
import { View, StyleSheet, Alert } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Screen, AppText, Avatar, Button, Spinner } from '@/design/components';
import { Header } from '@/design/components/header';
import { useTheme } from '@/design/theme';
import { spacing } from '@/design/tokens/spacing';
import { radius } from '@/design/tokens/radius';
import { fontSize, fontWeight } from '@/design/tokens/typography';
import { useJoinLinkPreviewsQuery, useRequestJoinGroupChatMutation } from '@/features/messages/hooks/useConversations';

export default function JoinGroupPage() {
    const { code: rawCode } = useLocalSearchParams<{ code: string }>();
    const code = Array.isArray(rawCode) ? rawCode[0] : rawCode;
    const { t } = useTranslation();
    const theme = useTheme();
    const router = useRouter();

    // Query join link preview details
    const { data: previewData, isLoading, isError } = useJoinLinkPreviewsQuery(code ? [code] : undefined);
    const joinMutation = useRequestJoinGroupChatMutation();

    const preview = useMemo(() => {
        return (previewData as any)?.previews?.[0];
    }, [previewData]);

    const handleJoin = () => {
        if (!code) return;

        joinMutation.mutate(
            { code },
            {
                onSuccess: (res: any) => {
                    if (res?.convo?.id) {
                        // Successfully joined, redirect directly to the convo
                        router.replace(`/messages/${res.convo.id}` as any);
                    } else {
                        // Request submitted
                        Alert.alert(
                            t('success') || 'Success',
                            t('messages.joinRequested') || 'Join requested!',
                            [{ text: 'OK', onPress: () => router.replace('/messages') }]
                        );
                    }
                },
                onError: (err: any) => {
                    Alert.alert(
                        t('error') || 'Error',
                        err.message || 'Failed to join group chat.'
                    );
                },
            }
        );
    };

    if (isLoading) {
        return (
            <Screen style={[styles.centered, { backgroundColor: theme.colors.background }]}>
                <Spinner size="large" />
            </Screen>
        );
    }

    if (isError || !preview) {
        return (
            <Screen noPadding style={{ flex: 1, backgroundColor: theme.colors.background }}>
                <Header title={t('messages.joinGroup') || 'Join Group'} showBackButton borderBottom />
                <View style={styles.errorContainer}>
                    <AppText style={[styles.errorText, { color: theme.colors.textSecondary }]}>
                        {t('messages.joinLinkInvalid') || 'This invite link is no longer available.'}
                    </AppText>
                    <Button
                        label={t('back') || 'Go Back'}
                        variant="primary"
                        onPress={() => router.replace('/messages')}
                        style={styles.backButton}
                    />
                </View>
            </Screen>
        );
    }

    const memberCount = preview.memberCount ?? (preview as any).membersCount ?? 0;

    return (
        <Screen noPadding style={{ flex: 1, backgroundColor: theme.colors.background }}>
            <Header title={t('messages.joinGroup') || 'Join Group'} showBackButton borderBottom />

            <View style={styles.content}>
                <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
                    <View style={styles.avatarContainer}>
                        <Avatar uri={preview.avatar} label={preview.name} size={96} />
                    </View>

                    <AppText variant="title" style={[styles.title, { color: theme.colors.textPrimary }]}>
                        {preview.name}
                    </AppText>

                    <AppText variant="bodyMuted" style={styles.membersCount}>
                        {t('messages.members') || 'Members'}: {memberCount}
                    </AppText>

                    {preview.description && (
                        <AppText variant="body" style={[styles.description, { color: theme.colors.textSecondary }]}>
                            {preview.description}
                        </AppText>
                    )}

                    <Button
                        label={t('messages.joinGroup') || 'Join Group'}
                        variant="primary"
                        onPress={handleJoin}
                        disabled={joinMutation.isPending}
                        loading={joinMutation.isPending}
                        style={styles.joinButton}
                    />
                </View>
            </View>
        </Screen>
    );
}

const styles = StyleSheet.create({
    centered: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    errorContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: spacing.lg,
    },
    errorText: {
        fontSize: fontSize.md,
        textAlign: 'center',
        marginBottom: spacing.md,
    },
    backButton: {
        minWidth: 150,
    },
    content: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: spacing.md,
    },
    card: {
        width: '100%',
        maxWidth: 500,
        padding: spacing.lg,
        borderRadius: radius.md,
        borderWidth: 1,
        alignItems: 'center',
    },
    avatarContainer: {
        marginBottom: spacing.md,
    },
    title: {
        fontSize: fontSize.lg,
        fontWeight: fontWeight.bold,
        textAlign: 'center',
        marginBottom: spacing.xs,
    },
    membersCount: {
        fontSize: fontSize.sm,
        marginBottom: spacing.md,
    },
    description: {
        fontSize: fontSize.md,
        textAlign: 'center',
        marginBottom: spacing.lg,
        paddingHorizontal: spacing.sm,
    },
    joinButton: {
        width: '100%',
        paddingVertical: spacing.sm,
    },
});
