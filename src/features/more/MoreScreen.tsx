import React from 'react';
import { ScrollView, Platform } from 'react-native';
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
import { AppText } from '@/design/components/typography/AppText';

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
      if (data) {
        upsertProfileCache(data);
      }
      return data;
    },
    enabled: !!agent && !!session?.handle,
    placeholderData: (prev) => prev ?? (session?.handle ? queryClient.getQueryData(['profile', session.handle]) as any : undefined),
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
      {/* Primary Actions */}
      <List.Section>
        <List.Item
          title={
            myProfile?.displayName ?? session?.handle ?? t('navigation.profile')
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
          title={t('navigation.following')}
          left={() => <Icon name="person-add" size="md" color={theme.colors.textPrimary} />}
          onPress={gotoFollowing}
        />
        <List.Item
          title={t('navigation.followers')}
          left={() => <Icon name="people" size="md" color={theme.colors.textPrimary} />}
          onPress={gotoFollowers}
        />
        <List.Item
          title={t('settings.title')}
          left={() => <Icon name="settings" size="md" color={theme.colors.textPrimary} />}
          onPress={gotoSettings}
        />
      </List.Section>

      {/* Shortcuts */}
      <List.Section>
        <List.Subheader style={{ color: theme.colors.textSecondary }}>{t('shortcuts.title')}</List.Subheader>

        <List.Item
          title={t('navigation.feeds')}
          left={() => <Icon name="number-symbol" size="md" color={theme.colors.textPrimary} />}
          onPress={() => router.push('/feeds' as any)}
        />
        <List.Item
          title={t('navigation.bookmarks')}
          left={() => <Icon name="bookmark" size="md" color={theme.colors.textPrimary} />}
          onPress={() => router.push('/you/bookmarks' as any)}
        />
        <List.Item
          title={t('lists.title')}
          left={() => <Icon name="list" size="md" color={theme.colors.textPrimary} />}
          onPress={() => router.push('/you/lists' as any)}
        />
        <List.Item
          title={t('liked.title')}
          left={() => <Icon name="heart" size="md" color={theme.colors.textPrimary} />}
          onPress={() => router.push('/liked' as any)}
        />
      </List.Section>

      {/* Others */}
      <List.Section>
        <List.Subheader style={{ color: theme.colors.textSecondary }}>{t('others.title')}</List.Subheader>
        <List.Item
          title={t('navigation.inviteFriends')}
          left={() => <Icon name="person-add" size="md" color={theme.colors.textPrimary} />}
          onPress={() => router.push('/invite' as any)}
        />
        <List.Item
          title={
            <AppText style={{ color: theme.colors.error }}>
              {t('common.logout')}
            </AppText>
          }
          left={() => <Icon name="sign-out" size="md" color={theme.colors.error} />}
          onPress={() => {
            logout();
            router.replace('/(auth)/login' as any);
          }}
        />
      </List.Section>
    </Stack>
  );

  return (
    <Screen noPadding safeAreaEdges={['left', 'right', 'top']}>
      <Header
        title={t('navigation.more')}
        variant="large"
        rightActions={[{
          icon: 'qr-code',
          onPress: () => console.log('QR Code placeholder'),
          accessibilityLabel: 'QR Code',
        }]}
      />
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
