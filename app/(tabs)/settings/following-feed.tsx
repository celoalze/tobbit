import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useTheme } from '@/design/theme';
import { Switch } from '@/design/components/switches';
import { Icon } from '@/design/components/icons';
import { SettingsSubPage } from '@/features/settings/SettingsSubPage';
import { useTranslation } from 'react-i18next';
import { Row, Stack, AppText } from '@/design/components';
import { spacing } from '@/design/tokens/spacing';
import { useSession } from '@/core/state/session';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
    DEFAULT_FOLLOWING_FEED_PREFERENCES,
    FollowingFeedPreferences,
    useFollowingFeedPreferences,
} from '@/features/feed/hooks/useFollowingFeedPreferences';

export default function FollowingFeedSettingsScreen() {
    const theme = useTheme();
    const { t } = useTranslation();
    const { agent } = useSession();
    const queryClient = useQueryClient();
    const { data: prefs } = useFollowingFeedPreferences();
    const [localPrefs, setLocalPrefs] = React.useState<FollowingFeedPreferences>(
        prefs ?? DEFAULT_FOLLOWING_FEED_PREFERENCES
    );

    React.useEffect(() => {
        if (prefs) setLocalPrefs(prefs);
    }, [prefs]);

    const updatePref = useMutation({
        mutationFn: async (next: Partial<FollowingFeedPreferences>) => {
            if (!agent) return;
            await agent.setFeedViewPrefs('home', next);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['following-feed-preferences'] });
            queryClient.invalidateQueries({ queryKey: ['feed'] });
        },
    });

    const handleToggle = React.useCallback((key: keyof FollowingFeedPreferences, value: boolean) => {
        setLocalPrefs(prev => ({ ...prev, [key]: value }));
        updatePref.mutate({ [key]: value });
    }, [updatePref]);

    const showQuotes = !localPrefs.hideQuotePosts;
    const showReposts = !localPrefs.hideReposts;

    return (
        <SettingsSubPage title={t('settings.followingFeed', 'Following feed')}>
            <View style={styles.container}>
                <View style={styles.section}>
                    <AppText variant="caption" color={theme.colors.textSecondary} style={{ paddingHorizontal: spacing.md, paddingBottom: spacing.md }}>
                        {t('settings.followingFeedDescription', 'Customize which updates appear in your Following feed.')}
                    </AppText>

                    <Row align="center" style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.md }}>
                        <Icon name="text-quote" size={24} color={theme.colors.textPrimary} style={{ marginRight: spacing.md }} />
                        <Stack style={{ flex: 1 }}>
                            <AppText variant="body">{t('settings.showQuotes', 'Show quotes')}</AppText>
                            <AppText variant="caption" color={theme.colors.textSecondary}>
                                {t('settings.showQuotesDescription', 'Include quoted posts in your Following feed.')}
                            </AppText>
                        </Stack>
                        <Switch value={showQuotes} onValueChange={(value) => handleToggle('hideQuotePosts', !value)} />
                    </Row>

                    <Row align="center" style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.md }}>
                        <Icon name="repost" size={24} color={theme.colors.textPrimary} style={{ marginRight: spacing.md }} />
                        <Stack style={{ flex: 1 }}>
                            <AppText variant="body">{t('settings.showReposts', 'Show reshares')}</AppText>
                            <AppText variant="caption" color={theme.colors.textSecondary}>
                                {t('settings.showRepostsDescription', 'Include reposts in your Following feed.')}
                            </AppText>
                        </Stack>
                        <Switch value={showReposts} onValueChange={(value) => handleToggle('hideReposts', !value)} />
                    </Row>
                </View>
            </View>
        </SettingsSubPage>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    section: {
        marginBottom: 24,
    },
});
