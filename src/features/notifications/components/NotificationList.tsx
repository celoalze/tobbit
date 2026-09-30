import React, { useMemo, useCallback } from 'react';
import { View, Platform, useWindowDimensions, RefreshControl, ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { FlashList } from '@shopify/flash-list';
import { useTheme } from '@/design/theme';
import { spacing } from '@/design/tokens/spacing';
import useNotifications, { AppNotification } from '../hooks/useNotifications';
import NotificationRow from './NotificationRow';
import { Spinner } from '@/design/components/progress';
import { AppText } from '@/design/components/typography/AppText';
import { shouldKeepNotification } from '@/core/services/ContentFilterService';

interface Props {
  selectedFilter: string;
  ListHeaderComponent?: React.ReactElement | null;
}

const NotificationList = ({ selectedFilter, ListHeaderComponent }: Props) => {
  const { width } = useWindowDimensions();
  const isDesktop = Platform.OS === 'web' && width >= 1024;
  const theme = useTheme();
  const { t } = useTranslation();
  const { notifications, isLoading, error, loadMore, refetch, isRefetching } = useNotifications();

  const filteredNotifications = useMemo(() => {
    const visibleNotifications = notifications.filter(n => shouldKeepNotification(n.reason, n.post));
    if (selectedFilter === 'All') {
      return visibleNotifications;
    }
    let filterKey = selectedFilter.toLowerCase();
    if (filterKey.endsWith('s')) {
      filterKey = filterKey.slice(0, -1);
    }
    if (filterKey === 'replie') {
      filterKey = 'reply';
    }
    if (filterKey === 'follower') {
      filterKey = 'follow';
    }
    return visibleNotifications.filter(n => n.reason === filterKey);
  }, [notifications, selectedFilter]);

  const showSidebar = Platform.OS === 'web' && width >= 1280;
  const sidebarWidth = 334;

  const rowStyle = useMemo<ViewStyle | undefined>(() => {
    if (Platform.OS !== 'web') return undefined;
    return {
      width: '100%',
      alignItems: 'center',
    };
  }, []);

  const contentStyle = useMemo<ViewStyle | undefined>(() => {
    if (Platform.OS !== 'web') return undefined;
    return {
      width: '100%',
      maxWidth: 720,
    };
  }, []);

  if (error) {
    return <AppText style={{ color: theme.colors.error, textAlign: 'center', marginTop: spacing.md }}>{error}</AppText>;
  }


  if (!isLoading && filteredNotifications.length === 0) {
    const content = (
      <AppText
        style={{ textAlign: 'center', marginTop: spacing.md, color: theme.colors.textSecondary }}
      >
        {t('notifications.none')}
      </AppText>
    );
    if (Platform.OS === 'web') {
      return (
        <View style={rowStyle}>
          <View style={contentStyle}>
            {ListHeaderComponent}
            {content}
          </View>
        </View>
      );
    }
    return (
      <View>
        {ListHeaderComponent}
        {content}
      </View>
    );
  }

  // if (isDesktop) logic removed to enforce FlashList usage

  const renderNotification = useCallback(({ item }: { item: AppNotification }) => {
    const content = <NotificationRow notification={item} />;
    if (Platform.OS === 'web') {
      return (
        <View style={rowStyle}>
          <View style={contentStyle}>
            {content}
          </View>
        </View>
      );
    }
    return content;
  }, [rowStyle, contentStyle]);

  return (
    <FlashList
      data={filteredNotifications}
      renderItem={renderNotification}
      keyExtractor={(item) => item.uri}
      drawDistance={600}
      // Remove scrollEnabled check, let it scroll naturally
      style={{ flex: 1 }}
      onEndReached={loadMore}
      onEndReachedThreshold={0.5}
      getItemType={(item) => 'notification'}
      ListHeaderComponent={
        ListHeaderComponent && Platform.OS === 'web' ? (
          <View style={rowStyle}>
            <View style={contentStyle}>
              {ListHeaderComponent}
            </View>
          </View>
        ) : ListHeaderComponent
      }
      ListFooterComponent={
        isLoading ? (
          Platform.OS === 'web' ? (
            <View style={rowStyle}>
              <View style={[contentStyle, { padding: spacing.md }]}>
                <Spinner />
              </View>
            </View>
          ) : <View style={{ padding: spacing.md }}><Spinner /></View>
        ) : null
      }
      refreshControl={
        <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={theme.colors.primary} />
      }
      contentContainerStyle={{ paddingBottom: spacing.xl }}
    />
  );
};

export default NotificationList;
