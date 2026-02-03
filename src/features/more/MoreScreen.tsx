import React from 'react';
import { View, ScrollView, Platform } from 'react-native';
import { useTheme } from '@/design/theme';
import { List } from '@/design/components';
import { useTranslation } from 'react-i18next';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { queryClient } from '@/core/state/queryClient';
import { upsertProfileCache } from '@/core/state/profileCache';

import { useSession } from '@/core/state/session';
import { Header } from '@/design/components/header';
import { Stack, Icon, Avatar, Screen } from '@/design/components';
import { spacing } from '@/design/tokens/spacing';
import { getProfilePath } from '@/core/config';

/**
 * MoreScreen
 * ---------------------------------------------------
 * Main screen rendered inside the More tab.
 * Displays shortcuts, user profile entry and settings navigation.
 * ---------------------------------------------------
 */
export const MoreScreen: React.FC = () => {
  const theme = useTheme();
  const { t } = useTranslation();
  const { session, logout, agent } = useSession();

  // Fetch logged-in profile to retrieve avatar and displayName
  const { data: myProfile } = useQuery({
    queryKey: ['my-profile', session?.handle],
    queryFn: async () => {
      if (!agent || !session?.handle) return null;
      const { data } = await agent.getProfile({ actor: session.handle });
      return data;
    },
    enabled: !!agent && !!session?.handle,
    placeholderData: () => {
      if (!session?.handle) return undefined;
      return queryClient.getQueryData(['profile', session.handle]);
    },
    keepPreviousData: true,
    onSuccess: (data) => upsertProfileCache(data),
  });

  const gotoProfile = () => {
    if (session?.handle) {
      router.push(getProfilePath(session.handle) as any);
    } else if (session?.did) {
      router.push(getProfilePath(session.did) as any);
    }
  };

  const gotoSettings = () => {
    router.push('/settings');
  };

  const gotoFollowing = () => {
    if (session?.handle) {
      router.push(`${getProfilePath(session.handle)}/following` as any);
    } else if (session?.did) {
      router.push(`${getProfilePath(session.did)}/following` as any);
    }
  };

  const gotoFollowers = () => {
    if (session?.handle) {
      router.push(`${getProfilePath(session.handle)}/followers` as any);
    } else if (session?.did) {
      router.push(`${getProfilePath(session.did)}/followers` as any);
    }
  };

  const content = (
    <Stack gap="sm">
      <Header
        title={t('navigation.more', 'More')}
        variant="large"
        rightActions={[{
          icon: 'qrcode',
          onPress: () => console.log('QR Code placeholder'),
          accessibilityLabel: 'QR Code',
        }]}
        borderBottom={true}
      />

      {/* Primary Actions */}
      <List.Section>
        <List.Item
          title={
            myProfile?.displayName ?? session?.displayName ?? t('navigation.profile', 'Your profile')
          }
          description={session?.handle ? `@${session.handle}` : undefined}
          left={() => (
            <Avatar
              size={40}
              uri={myProfile?.avatar ?? undefined}
              fallbackIcon="account"
              style={{ marginRight: spacing.sm }}
            />
          )}
          onPress={gotoProfile}
        />

        <List.Item
          title={t('navigation.following', 'Following')}
          left={(props) => <Icon name="person-add" size="md" color={theme.colors.textPrimary} style={props.style} />}
          onPress={gotoFollowing}
        />
        <List.Item
          title={t('navigation.followers', 'Followers')}
          left={(props) => <Icon name="people" size="md" color={theme.colors.textPrimary} style={props.style} />}
          onPress={gotoFollowers}
        />
        <List.Item
          title={t('settings.title', 'Settings')}
          left={(props) => <Icon name="settings" size="md" color={theme.colors.textPrimary} style={props.style} />}
          onPress={gotoSettings}
        />
      </List.Section>

      {/* Shortcuts */}
      <List.Section>
        <List.Subheader style={{ color: theme.colors.textSecondary }}>{t('shortcuts.title', 'Shortcuts')}</List.Subheader>

        <List.Item
          title={t('navigation.feeds', 'Feeds')}
          left={(props) => <Icon name="pound" size="md" color={theme.colors.textPrimary} style={props.style} />}
          onPress={() => router.push('/feeds' as any)}
        />
        <List.Item
          title={t('navigation.bookmarks', 'Bookmarks')}
          left={(props) => <Icon name="bookmark" size="md" color={theme.colors.textPrimary} style={props.style} />}
          onPress={() => router.push('/you/bookmarks' as any)}
        />
        <List.Item
          title={t('lists.title', 'Lists')}
          left={(props) => <Icon name="list" size="md" color={theme.colors.textPrimary} style={props.style} />}
          onPress={() => router.push('/you/lists' as any)}
        />
        <List.Item
          title={t('liked.title', 'Liked')}
          left={(props) => <Icon name="heart" size="md" color={theme.colors.textPrimary} style={props.style} />}
          onPress={() => router.push('/liked' as any)}
        />
      </List.Section>

      {/* Others */}
      <List.Section>
        <List.Subheader style={{ color: theme.colors.textSecondary }}>{t('others.title', 'Others')}</List.Subheader>
        <List.Item
          title={t('navigation.inviteFriends', 'Invite Friends')}
          left={(props) => <Icon name="person-add" size="md" color={theme.colors.textPrimary} style={props.style} />}
          onPress={() => router.push('/invite' as any)}
        />
        <List.Item
          title={t('common.logout', 'Logout')}
          titleStyle={{ color: theme.colors.error }}
          left={(props) => <Icon name="logout" size="md" color={theme.colors.error} style={props.style} />}
          onPress={() => {
            logout();
            router.replace('/(auth)/login' as any);
          }}
        />
      </List.Section>
    </Stack>
  );

  return (
    <Screen noPadding>
      {Platform.OS === 'web' ? (
        <ScrollView style={[{ flex: 1, width: '100%' }]} contentContainerStyle={{ alignSelf: 'center', width: '100%' }}>
          {content}
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: spacing.xl }}>
          {content}
        </ScrollView>
      )}
    </Screen>
  );
};

export default MoreScreen;

