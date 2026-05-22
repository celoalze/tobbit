import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useTheme } from '@/design/theme';
import { SettingsSubPage } from '@/features/settings/SettingsSubPage';
import { useTranslation } from 'react-i18next';
import { APP_NAME } from '@/core/config';
import { List, AppText } from '@/design/components';
import { Icon } from '@/design/components/icons';
import { spacing } from '@/design/tokens/spacing';
import { IconName } from '@/design/tokens/iconography';

export default function AboutSettingsScreen() {
  const theme = useTheme();
  const { t } = useTranslation();

  const menuItems: Array<{ title: string; icon: IconName }> = [
    { title: t('settings.termsOfService'), icon: 'document' },
    { title: t('settings.privacyPolicy'), icon: 'shield' },
    { title: t('settings.licenses'), icon: 'document-text' },
  ];

  return (
    <SettingsSubPage title={t('settings.about')}>
      <View style={styles.container}>
        {/* App Info */}
        <View style={styles.section}>
          <View style={styles.appInfo}>
            <AppText variant="h2" style={{ marginBottom: spacing.sm }}>
              {APP_NAME}
            </AppText>
            <AppText variant="body" color={theme.colors.textSecondary} style={{ marginBottom: spacing.md }}>
              {t('settings.version')} 1.0.0
            </AppText>
            <AppText variant="caption" color={theme.colors.textSecondary} style={{ textAlign: 'center', lineHeight: 20 }}>
              {t('settings.appDescription')}
            </AppText>
          </View>
        </View>

        {/* About Options */}
        <List.Section bottomSpacing="xl">
          {menuItems.map((item, index) => (
            <List.Item
              key={index}
              title={item.title}
              left={(props: any) => <Icon name={item.icon} size={props.size} color={theme.colors.textPrimary} style={props.style} />}
              right={(props: any) => <Icon name="chevron-right" size={props.size} color={theme.colors.textPrimary} style={props.style} />}
              onPress={() => { }}
            />
          ))}
        </List.Section>
      </View>
    </SettingsSubPage>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  section: {
    marginBottom: 24,
  },
  appInfo: {
    alignItems: 'center',
    padding: 24,
  },
});
