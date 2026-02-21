import React from 'react';
import { View } from 'react-native';
import { TouchableRipple } from '@/design/components/buttons';
import { useTheme } from '@/design/theme';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '@/core/hooks/useAppTheme';
import { useTrendingTopics } from '@/features/search/hooks/useTrendingTopics';
import { Stack, Row, AppText } from '@/design/components';
import { spacing } from '@/design/tokens/spacing';
import { fontSize } from '@/design/tokens/typography';

interface TrendingTopicsProps {
  onTopicPress: (topic: string) => void;
  limit?: number;
}

export function TrendingTopics({ onTopicPress, limit = 5 }: TrendingTopicsProps) {
  const { theme, isThemeReady } = useAppTheme();
  const { t } = useTranslation();
  const { data, isLoading, error } = useTrendingTopics(limit);

  if (!isThemeReady || !theme) {
    return null;
  }

  if (isLoading) {
    return (
      <Stack align="center" style={{ paddingHorizontal: spacing.lg, paddingVertical: spacing.xl }}>
        <AppText color={theme.colors.textSecondary}>{t('common.loading')}</AppText>
      </Stack>
    );
  }

  if (error || !data?.topics || data.topics.length === 0) {
    // Optionally return nothing or an error state, but silence is often gold here
    return null;
  }

  const topics = data.topics.slice(0, limit);

  const formatPostCount = (count?: number) => {
    if (!count) return '';
    if (count >= 1000000) return `${(count / 1000000).toFixed(1)}M ${t('search.postsSuffix')}`;
    if (count >= 1000) return `${(count / 1000).toFixed(1)}K ${t('search.postsSuffix')}`;
    return `${count.toLocaleString()} ${t('search.postsSuffix')}`;
  };

  return (
    <Stack style={{ paddingBottom: spacing.md }}>
      <Row justify="space-between" align="center" style={{ paddingHorizontal: spacing.lg, paddingVertical: spacing.md }}>
        <AppText variant="h2" style={{ fontWeight: '900', fontSize: fontSize.lg }}>
          {t('search.whatsHappening')}
        </AppText>
      </Row>

      {topics.map((topic, index) => {
        const displayName = topic.displayName || topic.topic;

        return (
          <TouchableRipple
            key={topic.link}
            onPress={() => onTopicPress(topic.displayName || topic.topic || '')}
            style={{
              paddingHorizontal: spacing.sm,
              paddingVertical: spacing.sm,
            }}
          >
            <Stack gap="xxs">
              {/* Topic Name */}
              <AppText variant="body" style={{ fontWeight: 'bold' }}>
                {displayName}
              </AppText>

              {/* Context: Post Count - Category */}
              <Row justify="flex-start" align="center">
                <AppText variant="caption" color={theme.colors.textSecondary} style={{ fontSize: fontSize.xsPlus, fontWeight: '500' }}>
                  {topic.postCount ? formatPostCount(topic.postCount) : ''}
                  {topic.postCount && topic.category ? ' · ' : ''}
                  {topic.category ? `${t(`search.categories.${topic.category}`, { defaultValue: topic.category })}` : ''}
                </AppText>
              </Row>
            </Stack>
          </TouchableRipple>
        )
      })}

      <TouchableRipple onPress={() => { /* Navigate to show all */ }} style={{ padding: spacing.lg }}>
        <AppText color={theme.colors.primary}>{t('search.showMore')}</AppText>
      </TouchableRipple>
    </Stack >
  );
}
