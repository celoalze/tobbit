import React from 'react';
import { SeoHead } from '@/core/utils/SeoHead';
import { APP_NAME } from '@core/config';
import { View, StyleSheet } from 'react-native';
import { useTheme } from '@/design/theme';
import { Icon } from '@/design/components/icons';
import { TouchableRipple } from '@/design/components/buttons';
import { Avatar } from '@/design/components/icons';
import { useSession } from '@/core/state/session';
import { SettingsSubPage } from '@/features/settings/SettingsSubPage';
import { useTranslation } from 'react-i18next';
import { Row, Stack, AppText } from '@/design/components';
import { spacing } from '@/design/tokens/spacing';

export default function AccountSettingsScreen() {
  const theme = useTheme();
  const { session } = useSession();
  const { t } = useTranslation();

  const menuItems = [
    { title: t('settings.editProfile'), icon: 'PersonEditIcon' },
    { title: t('settings.changePassword'), icon: 'LockClosedIcon' },
    { title: t('settings.emailSettings'), icon: 'MailIcon' },
  ];

  return (
    <>
      <SeoHead
        title={`${t('settings.account')} - ${APP_NAME}`}
        description={`Manage your account settings on ${APP_NAME}.`}
      />
      <SettingsSubPage title={t('settings.account')}>
        <View style={styles.container}>
          {/* Profile Section */}
          <View style={styles.section}>
            <View style={styles.profileHeader}>
              <Avatar
                size={60}
                uri={session?.avatar}
                fallbackIcon="account"
              />
              <View style={styles.profileInfo}>
                <AppText variant="h4" style={{ marginBottom: 4 }}>
                  {session?.displayName || session?.handle}
                </AppText>
                <AppText variant="caption" color={theme.colors.textSecondary}>
                  @{session?.handle}
                </AppText>
              </View>
            </View>
          </View>

          {/* Account Options */}
          <View style={styles.section}>
            {menuItems.map((item, index) => (
              <TouchableRipple key={index} onPress={() => { }}>
                <Row align="center" style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.md }}>
                  <Icon name={item.icon} size={24} color={theme.colors.textPrimary} style={{ marginRight: spacing.md }} />
                  <AppText variant="body" style={{ flex: 1 }}>{item.title}</AppText>
                  <Icon name="ChevronRightIcon" size={24} color={theme.colors.textSecondary} />
                </Row>
              </TouchableRipple>
            ))}
          </View>

          {/* Account Info */}
          <View style={styles.section}>
            <Row align="center" style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.md }}>
              <Icon name="InfoIcon" size={24} color={theme.colors.textPrimary} style={{ marginRight: spacing.md }} />
              <Stack style={{ flex: 1 }}>
                <AppText variant="body">{t('settings.accountInfo')}</AppText>
                <AppText variant="caption" color={theme.colors.textSecondary}>{session?.did}</AppText>
              </Stack>
            </Row>
          </View>
        </View>
      </SettingsSubPage>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  section: {
    marginBottom: 24,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  profileInfo: {
    marginLeft: 16,
    flex: 1,
  },
});
