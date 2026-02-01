import React, { useCallback } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSuggestedFollows } from '@/features/search/hooks/useSuggestedFollows';
import { User, ProfileListProps, ProfileCard } from '@/features/user';
import { Stack, List } from '@/design/components/lists';
import { AppText } from '@/design/components/typography/AppText';
import { spacing } from '@/design/tokens/spacing';
import { Button } from '@/design/components/buttons';
import { useTheme } from '@/design/theme';
import { formatNumber } from '@/core/utils';
import { getProfilePath } from '@/core/config';

interface SuggestedProfilesProps {
    variant?: 'sidebar' | 'list';
    limit?: number;
    onFollow?: (did: string) => void;
}

export const SuggestedProfiles = React.memo(({ variant = 'list', limit = 5, onFollow }: SuggestedProfilesProps) => {
    const { t } = useTranslation();
    const router = useRouter();
    const { data: suggestions } = useSuggestedFollows(limit);
    const { theme } = useTheme();

    if (!suggestions || suggestions.length === 0) {
        return null;
    }

    return (
        <Stack gap={variant === 'sidebar' ? 'sm' : 'xs'}>
            <AppText variant="h3" style={{ marginBottom: variant === 'sidebar' ? spacing.sm : spacing.xs }}>
                {t('sidebar.suggestions', 'Suggested Profiles')}
            </AppText>

            {suggestions.map((profile) => (
                <List.Item
                    key={profile.did}
                    title={profile.displayName || profile.handle}
                    description={`@${profile.handle}`}
                    left={
                        <List.Avatar
                            src={profile.avatar}
                            name={profile.displayName || profile.handle}
                        />
                    }
                    right={
                        <Button
                            variant="primary" // Logic for following state to be added
                            size="sm"
                            label={t('common.follow', 'Follow')}
                            onPress={() => onFollow?.(profile.did)}
                            style={{ borderRadius: 20, minWidth: 80 }}
                        />
                    }
                    onPress={() => router.push(getProfilePath(profile.handle) as any)}
                />
            ))}
        </Stack>
    );
});
