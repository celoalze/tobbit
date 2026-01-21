import { View } from 'react-native';
import { Screen } from '@/design/components';

import { useTheme } from '@/design/theme';
import NotificationsHeader from '@/features/notifications/NotificationsHeader';
import NotificationList from '@/features/notifications/NotificationList';
import { useState } from 'react';
import React from 'react';
import { SeoHead } from '@/core/utils/SeoHead';
import { APP_NAME } from '@core/config';
import { useTranslation } from 'react-i18next';
import { useFocusEffect } from 'expo-router';
import { useLayout } from '@/core/contexts/LayoutContext';
import { useCallback } from 'react';

const NotificationsScreenComponent = () => {
  const theme = useTheme();
  const { t } = useTranslation();
  const [selectedFilter, setSelectedFilter] = useState('All');
  const { setActiveSection } = useLayout();

  useFocusEffect(
    useCallback(() => {
      setActiveSection('notifications');
    }, [setActiveSection])
  );

  // filters definition removed as it is handled in NotificationsHeader

  const renderHeader = (
    <NotificationsHeader
      selectedFilter={selectedFilter}
      onFilterChange={setSelectedFilter}
    />
  );

  return (
    <Screen contentContainerStyle={{ flex: 1, backgroundColor: theme.colors.background }}>
      <SeoHead
        title={`${t('navigation.notifications')} - ${APP_NAME}`}
        description={t('notifications.seoDescription', `Stay updated with notifications on ${APP_NAME}.`)}
      />
      <NotificationList selectedFilter={selectedFilter} ListHeaderComponent={renderHeader} />
    </Screen>
  );
};

export default function NotificationsTab() {
  return <NotificationsScreenComponent />;
}


