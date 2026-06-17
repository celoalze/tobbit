import React, { useState, useCallback } from 'react';
import { View } from 'react-native';
import { Screen } from '@/design/components';
import { useTheme } from '@/design/theme';
import NotificationsHeader from '../components/NotificationsHeader';
import NotificationList from '../components/NotificationList';
import { SeoHead } from '@/core/utils/SeoHead';
import { APP_NAME } from '@core/config';
import { useTranslation } from 'react-i18next';
import { useFocusEffect } from 'expo-router';
import { useLayout } from '@/core/contexts/LayoutContext';

export const NotificationsScreen = () => {
  const theme = useTheme();
  const { t } = useTranslation();
  const [selectedFilter, setSelectedFilter] = useState('All');
  const { setActiveSection } = useLayout();

  useFocusEffect(
    useCallback(() => {
      setActiveSection('notifications');
    }, [setActiveSection])
  );

  const renderHeader = (
    <NotificationsHeader
      selectedFilter={selectedFilter}
      onFilterChange={setSelectedFilter}
    />
  );

  return (
    <Screen noPadding safeAreaEdges={['left', 'right', 'top']}>
      <SeoHead
        title={`${t('navigation.notifications')} - ${APP_NAME}`}
        description={t('notifications.seoDescription')}
      />
      {renderHeader}
      <NotificationList selectedFilter={selectedFilter} />
    </Screen>
  );
};

export default NotificationsScreen;
