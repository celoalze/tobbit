import React from 'react';
import { ScrollView, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/design/theme';
import { TouchableRipple } from '@/design/components/buttons';
import { Icon } from '@/design/components/icons';
import { safeGoBack } from '@/core/utils';
import { Header } from '@/design/components/header';
import { SeoHead } from '@/core/utils/SeoHead';
import { APP_NAME } from '@core/config';
import { Screen, Stack, Row, AppText } from '@/design/components';
import { spacing } from '@/design/tokens/spacing';

interface SettingsItem {
  id: string;
  title: string;
  icon: string;
  route: string;
  color?: string;
}

const SettingsScreen = () => {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();

  const settingsItems: SettingsItem[] = [
    { id: 'account', title: t('settings.account'), icon: 'PersonIcon', route: '/settings/account' },
    { id: 'privacy', title: t('settings.privacy'), icon: 'ShieldIcon', route: '/settings/privacy' },
    { id: 'moderation', title: t('settings.moderation'), icon: 'GavelIcon', route: '/settings/moderation' },
    { id: 'followingFeed', title: t('settings.followingFeed', 'Following feed'), icon: 'broad-activity-feed', route: '/settings/following-feed' },
    { id: 'appearance', title: t('settings.appearance'), icon: 'ColorIcon', route: '/settings/appearance' },
    { id: 'accessibility', title: t('settings.accessibility'), icon: 'AccessibilityIcon', route: '/settings/accessibility' },
    { id: 'languages', title: t('settings.languages'), icon: 'GlobeIcon', route: '/settings/languages' },
    { id: 'help', title: t('settings.help'), icon: 'QuestionCircleIcon', route: '/settings/help' },
    { id: 'about', title: t('settings.about'), icon: 'InfoIcon', route: '/settings/about' },
  ];

  const handleItemPress = (route: string) => {
    router.push(route as any);
  };

  return (
    <Screen noPadding safeAreaEdges={['left', 'right', 'bottom']}>
      <SeoHead
        title={`${t('settings.title')} - ${APP_NAME}`}
        description={`Manage your preferences on ${APP_NAME}.`}
      />

      {/* Header handles top safe area */}
      <Header title={t('settings.title')} showBackButton={true} onBackPress={() => safeGoBack(router, '/(tabs)/more')} />

      <ScrollView style={{ flex: 1 }}>
        <Stack gap="xs" style={{ paddingVertical: spacing.sm }}>
          {settingsItems.map((item) => (
            <TouchableRipple
              key={item.id}
              onPress={() => handleItemPress(item.route)}
              style={{ paddingVertical: 4 }}
            >
              <Row
                align="center"
                style={{
                  paddingHorizontal: spacing.lg,
                  paddingVertical: spacing.md
                }}
              >
                <Icon
                  name={item.icon}
                  size={24}
                  color={theme.colors.textPrimary}
                  style={{ marginRight: spacing.lg }}
                />

                <AppText variant="body" style={{ flex: 1 }}>
                  {item.title}
                </AppText>

                <Icon
                  name="ChevronRightIcon"
                  size={24}
                  color={theme.colors.textSecondary}
                />
              </Row>
            </TouchableRipple>
          ))}
        </Stack>
      </ScrollView>
    </Screen>
  );
};

export default function SettingsTab() {
  return <SettingsScreen />;
}
