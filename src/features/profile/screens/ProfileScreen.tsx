import React, { useCallback, useState, useRef } from "react";
import { View, useWindowDimensions, Platform } from "react-native";
import { AppBskyActorDefs, AppBskyFeedDefs } from "@atproto/api";
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSession } from "@/core/state/session";
import { useTheme } from '@/design/theme';
import { Button } from '@/design/components/buttons';
import { useAuthModal } from '@/core/state/auth-modal';

import { ProfileFeed, ProfileFeedRef } from "@/features/profile/components/ProfileFeed";
import Composer from "@/features/composer/Composer";
// ProfileHeaderCard removed

import { Header } from '@/design/components/header';
import { Avatar } from '@/design/components/icons';
import { formatNumber } from '@/core/utils/format';
import { spacing } from '@/design/tokens/spacing';
import { FollowBar } from '@/features/profile/components/FollowBar';
import { ActivitySubscriptionModal } from '@/features/notifications/ActivitySubscriptionModal';
import { Skeleton } from '@/design/components/progress';

export interface ProfileScreenProps {
  actor: string;
  profile: AppBskyActorDefs.ProfileViewDetailed | null | undefined;
  profileIsLoading: boolean;
  onOpenDetails?: () => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({ actor, profile, profileIsLoading, onOpenDetails }) => {
  const { agent, session } = useSession();
  const { openModal } = useAuthModal();
  const { t } = useTranslation();
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isDesktop = Platform.OS === 'web' && width >= 1024;

  const [composerVisible, setComposerVisible] = useState(false);
  const [replyTo, setReplyTo] = useState<AppBskyFeedDefs.FeedViewPost | undefined>(undefined);
  const [quote, setQuote] = useState<AppBskyFeedDefs.FeedViewPost | undefined>(undefined);
  const feedRef = useRef<ProfileFeedRef>(null);

  const handleReply = useCallback((item: AppBskyFeedDefs.FeedViewPost) => {
    setReplyTo(item);
    setQuote(undefined);
    setComposerVisible(true);
  }, []);

  const handleQuote = useCallback((item: AppBskyFeedDefs.FeedViewPost) => {
    setQuote(item);
    setReplyTo(undefined);
    setComposerVisible(true);
  }, []);

  const [activityModalVisible, setActivityModalVisible] = useState(false);

  const handleHeaderAction = (action: 'follow' | 'edit' | 'mention' | 'notification' | 'menu' | 'search') => {
    console.log(`Profile action: ${action}`);
    if (action === 'menu' && onOpenDetails) {
      onOpenDetails();
    }
    if (action === 'notification') {
      if (!agent?.session) {
        openModal(t('auth.loginRequiredAction', 'Faca login para continuar.'));
        return;
      }
      setActivityModalVisible(true);
    }
  };

  const isCurrentUser = session?.did === profile?.did;
  const isSubscribed =
    !!profile?.viewer?.activitySubscription?.post ||
    !!profile?.viewer?.activitySubscription?.reply;

  return (
    <View style={{ flex: isDesktop ? 0 : 1, backgroundColor: theme.colors.background, minHeight: isDesktop ? '100%' : undefined, paddingTop: insets.top }}>
      {/* New Profile Navbar */}
      {/* Replaced ProfileNavbar with Shared Header */}
      {/* Header */}
      {
        profileIsLoading ? (
          <Header
            showBackButton
            borderBottom
            leftContent={<Skeleton width={30} height={30} borderRadius={15} />}
            centerContent={(
              <View style={{ width: '100%', alignItems: 'flex-start' }}>
                <Skeleton width={140} height={16} style={{ marginBottom: spacing.xs }} />
                <Skeleton width={100} height={12} />
              </View>
            )}
          />
        ) : profile ? (
          <Header
            showBackButton
            variant="default"
            borderBottom
            leftContent={
              <Avatar
                size={30}
                uri={profile.avatar}
                label={profile.displayName?.charAt(0).toUpperCase() ?? ''}
                fallbackIcon="account"
                style={{ marginRight: spacing.xs }}
              />
            }
            title={profile.displayName || profile.handle}
            subtitle={profile.followersCount !== undefined ? `${formatNumber(profile.followersCount)} ${t('profile.followers', 'followers')}` : undefined}
            rightContent={
              isCurrentUser ? (
                <Button
                  variant="outlined"
                  size="sm"
                  onPress={() => handleHeaderAction('edit')}
                  style={{ marginRight: spacing.xs }}
                >
                  {t('profile.edit', 'Edit')}
                </Button>
              ) : undefined
            }
            rightActions={[
              ...(isCurrentUser ? [] : [{
                icon: (isSubscribed ? 'alert-on-filled' : 'alert') as any,
                onPress: () => handleHeaderAction('notification'),
                accessibilityLabel: isSubscribed
                  ? t('profile.notificationsOn', 'Notifications on')
                  : t('profile.notificationsOff', 'Notifications off'),
              }]),
              {
                icon: 'search' as any,
                onPress: () => handleHeaderAction('search'),
                accessibilityLabel: 'Search'
              },
              {
                icon: 'info' as any,
                onPress: () => handleHeaderAction('menu'),
                accessibilityLabel: 'More options'
              }
            ]}
          />
        ) : null
      }

      <Composer
        visible={composerVisible}
        onClose={() => {
          setComposerVisible(false);
          setReplyTo(undefined);
          setQuote(undefined);
        }}
        replyTo={replyTo}
        quote={quote}
        onPost={() => {
          // Refresh feed after posting
        }}
      />

      <ProfileFeed
        feedRef={feedRef}
        type="author"
        authorDid={actor}
        filter="all"
        onReply={handleReply}
        onQuote={handleQuote}
        showFollowButton={false}
      />

      {profile && <FollowBar profile={profile} />}

      {profile && !isCurrentUser && (
        <ActivitySubscriptionModal
          visible={activityModalVisible}
          onDismiss={() => setActivityModalVisible(false)}
          profile={profile}
        />
      )}

      {/* FAB removed */}
    </View>
  );
};

export default ProfileScreen;
