import React from 'react';
import { View, ActivityIndicator } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/design/theme';
import { List } from '@/design/components/lists/Lists';
import { AppText } from '@/design/components/typography/AppText';
import { Button } from '@/design/components/buttons';
import { spacing } from '@/design/tokens/spacing';
import { useActorStarterPacks } from './useStarterPacks';
import { getStarterPackDescription, getStarterPackName, getStarterPackRecord, parseStarterPackUri } from './utils';

interface StarterPackListProps {
    actor: string;
    isOwner?: boolean;
    onOpenPack: (uri: string) => void;
    onCreatePress?: () => void;
}

export const StarterPackList = ({ actor, isOwner, onOpenPack, onCreatePress }: StarterPackListProps) => {
    const { t } = useTranslation();
    const theme = useTheme();
    const {
        starterPacks,
        isLoading,
        isFetchingNextPage,
        fetchNextPage,
        hasNextPage,
    } = useActorStarterPacks(actor);

    if (isLoading) {
        return (
            <View style={{ paddingVertical: spacing.lg, alignItems: 'center' }}>
                <ActivityIndicator color={theme.colors.primary} />
            </View>
        );
    }

    if (!starterPacks.length) {
        return (
            <View style={{ paddingHorizontal: spacing.lg, paddingVertical: spacing.xl, alignItems: 'center' }}>
                <AppText variant="body" color={theme.colors.textSecondary} style={{ textAlign: 'center' }}>
                    {t('starterPack.empty', 'No starter packs yet.')}
                </AppText>
                {isOwner && onCreatePress && (
                    <Button
                        variant="primary"
                        size="sm"
                        label={t('starterPack.create', 'Create starter pack')}
                        onPress={onCreatePress}
                        style={{ marginTop: spacing.md }}
                    />
                )}
            </View>
        );
    }

    return (
        <View style={{ paddingBottom: spacing.lg }}>
            {isOwner && onCreatePress && (
                <View style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.sm }}>
                    <Button
                        variant="primary"
                        size="sm"
                        label={t('starterPack.create', 'Create starter pack')}
                        onPress={onCreatePress}
                    />
                </View>
            )}
            <List.Section>
                {starterPacks.map((starterPack) => {
                    const record = getStarterPackRecord(starterPack.record);
                    const name = getStarterPackName(starterPack.record, t('starterPack.untitled', 'Untitled starter pack'));
                    const description = getStarterPackDescription(starterPack.record);
                    const peopleCount = starterPack.listItemCount ?? 0;
                    const feedsCount = record?.feeds?.length ?? 0;
                    const meta = `${t('starterPack.peopleCount', '{{count}} people', { count: peopleCount })} - ${t('starterPack.feedsCount', '{{count}} feeds', { count: feedsCount })}`;

                    return (
                        <List.Item
                            key={starterPack.uri}
                            title={name}
                            description={description || meta}
                            bottom={description ? (
                                <AppText variant="captionMuted">{meta}</AppText>
                            ) : undefined}
                            leftIcon="gift"
                            rightIcon="chevron-right"
                            onPress={() => {
                                const parsed = parseStarterPackUri(starterPack.uri);
                                const handle = starterPack.creator?.handle || parsed?.did;
                                if (parsed && handle) {
                                    onOpenPack(`/starter-pack/${encodeURIComponent(handle)}/${encodeURIComponent(parsed.rkey)}`);
                                } else {
                                    onOpenPack(starterPack.uri);
                                }
                            }}
                        />
                    );
                })}
            </List.Section>
            {hasNextPage && (
                <View style={{ paddingHorizontal: spacing.md, paddingTop: spacing.sm }}>
                    <Button
                        variant="ghost"
                        size="sm"
                        label={t('common.loadMore', 'Load more')}
                        onPress={() => fetchNextPage()}
                        loading={isFetchingNextPage}
                    />
                </View>
            )}
        </View>
    );
};

export default StarterPackList;
