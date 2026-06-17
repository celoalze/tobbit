import React from 'react';
import { ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { safeGoBack } from '@/core/utils';
import { Header } from '@/design/components/header';
import { SeoHead } from '@/core/utils/SeoHead';
import { APP_NAME } from '@core/config';
import { List, Screen, Stack, Icon } from '@/design/components';
import { spacing } from '@/design/tokens/spacing';
import { useTheme } from '@/design/theme';
import { IconName } from '@/design/tokens/iconography';

interface SettingsItem {
  id: string;
  title: string;
  icon: IconName;
  route: string;
  color?: string;
}

export const SettingsScreen = () => {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();

  const settingsItems: SettingsItem[] = [
    { id: 'account', title: t('settings.account'), icon: 'account', route: '/settings/account' },
    { id: 'privacy', title: t('settings.privacy'), icon: 'shield', route: '/settings/privacy' },
    { id: 'messages', title: t('navigation.messages') || 'Messages', icon: 'send', route: '/settings/messages' },
    { id: 'moderation', title: t('settings.moderation'), icon: 'gavel', route: '/settings/moderation' },
    { id: 'appearance', title: t('settings.appearance'), icon: 'color', route: '/settings/appearance' },
    { id: 'accessibility', title: t('settings.accessibility'), icon: 'accessibility', route: '/settings/accessibility' },
    { id: 'languages', title: t('settings.languages'), icon: 'globe', route: '/settings/languages' },
    { id: 'help', title: t('settings.help'), icon: 'question-circle', route: '/settings/help' },
    { id: 'about', title: t('settings.about'), icon: 'info', route: '/settings/about' },
  ];

  const handleItemPress = (route: string) => {
    router.push(route as any);
  };

  return (
    <Screen noPadding safeAreaEdges={['left', 'right', 'bottom']}>
      <SeoHead
        title={`${t('settings.title')} - ${APP_NAME}`}
        description={t('settings.preferencesDescription', { appName: APP_NAME })}
      />

      {/* Header handles top safe area */}
      <Header
        title={t('settings.title')}
        showBackButton={true}
        onBackPress={() => safeGoBack(router, '/(main)/(tabs)/you')}
        borderBottom={true}
      />

      <ScrollView style={{ flex: 1 }}>
        <Stack gap="xs" style={{ paddingVertical: spacing.sm }}>
          <List.Section>
            {settingsItems.map((item) => (
              <List.Item
                key={item.id}
                title={item.title}
                left={(props: { color: string; size: number }) => (
                  <Icon
                    name={item.icon}
                    size={props.size}
                    color={theme.colors.textPrimary}
                  />
                )}
                right={(props: { color: string; size: number }) => (
                  <Icon
                    name="chevron-right"
                    size={props.size}
                    color={theme.colors.textPrimary}
                  />
                )}
                onPress={() => handleItemPress(item.route)}
              />
            ))}
          </List.Section>
        </Stack>
      </ScrollView>
    </Screen>
  );
};

export default SettingsScreen;
