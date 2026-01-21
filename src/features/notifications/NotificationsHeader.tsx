import React from 'react';
import { View } from 'react-native';
import { useTheme } from '@/design/theme';
import { Chips } from '@/design/components/chips';
import { useTranslation } from 'react-i18next';
import { Header } from '@/design/components/header';
import { Icon } from '@/design/components/icons';
import { spacing } from '@/design/tokens/spacing';
import { TouchableOpacity } from 'react-native';

const filters = [
  { id: 'All', labelKey: 'notifications.filters.all' },
  { id: 'Likes', labelKey: 'notifications.filters.likes' },
  { id: 'Replies', labelKey: 'notifications.filters.replies' },
  { id: 'Mentions', labelKey: 'notifications.filters.mentions' },
  { id: 'Quotes', labelKey: 'notifications.filters.quotes' },
  { id: 'Reposts', labelKey: 'notifications.filters.reposts' },
  { id: 'Followers', labelKey: 'notifications.filters.followers' },
];

interface Props {
  selectedFilter: string;
  onFilterChange: (filter: string) => void;
}

const NotificationsHeader = ({ selectedFilter, onFilterChange }: Props) => {
  const { t } = useTranslation();
  const theme = useTheme();

  const chipItems = filters.map(filter => ({
    id: filter.id,
    label: t(filter.labelKey)
  }));

  return (
    <View style={{ backgroundColor: theme.colors.background }}>
      <Header
        title={t('notifications.title')}
        variant="large"
        borderBottom
        rightContent={
          <TouchableOpacity style={{ padding: spacing.xs }}>
            <Icon name="cog-outline" size={24} color={theme.colors.textPrimary} />
          </TouchableOpacity>
        }
      />
      <Chips
        items={chipItems}
        selectedId={selectedFilter}
        onSelect={onFilterChange}
        contentContainerStyle={{ paddingRight: spacing.lg }}
        style={{ paddingVertical: 0, paddingBottom: spacing.sm }}
      />
    </View>
  );
};

export default NotificationsHeader;
