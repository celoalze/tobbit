import React from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { useTheme } from '@/design/theme';
import { SettingsSubPage } from '@/features/settings/SettingsSubPage';
import { useTranslation } from 'react-i18next';
import { APP_NAME } from '@/core/config';
import { Row, Stack, AppText } from '@/design/components';
import { Icon } from '@/design/components/icons';
import { TouchableRipple } from '@/design/components/buttons';
import { spacing } from '@/design/tokens/spacing';

export default function AboutSettingsScreen() {
  const theme = useTheme();
  const { t } = useTranslation();

  const menuItems = [
    { title: t('settings.termsOfService'), icon: 'DocumentIcon' },
    { title: t('settings.privacyPolicy'), icon: 'ShieldIcon' },
    { title: t('settings.licenses'), icon: 'DocumentTextIcon' },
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
        <View style={styles.section}>
          {menuItems.map((item, index) => (
            <TouchableRipple key={index} onPress={() => { }}>
              <Row
                align="center"
                style={{
                  paddingHorizontal: spacing.md,
                  paddingVertical: spacing.md
                }}
              >
                <Icon
                  name={item.icon}
                  size={24}
                  color={theme.colors.textPrimary}
                  style={{ marginRight: spacing.md }}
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
        </View>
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