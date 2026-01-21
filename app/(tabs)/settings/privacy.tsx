import React from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { useTheme } from '@/design/theme';
import { Switch } from '@/design/components/switches';
import { Icon } from '@/design/components/icons';
import { SettingsSubPage } from '@/features/settings/SettingsSubPage';
import { useTranslation } from 'react-i18next';
import { Row, Stack, AppText } from '@/design/components';
import { spacing } from '@/design/tokens/spacing';
import { getBiometricsEnabled, setBiometricsEnabled } from '@/core/sync/biometricPreference';

export default function PrivacySettingsScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const [privateProfile, setPrivateProfile] = React.useState(false);
  const [showActivity, setShowActivity] = React.useState(true);
  const [biometricsLock, setBiometricsLock] = React.useState(true);

  React.useEffect(() => {
    (async () => {
      if (Platform.OS === 'web') {
        setBiometricsLock(false);
        return;
      }
      const enabled = await getBiometricsEnabled();
      setBiometricsLock(enabled);
    })();
  }, []);

  const handleToggleBiometrics = React.useCallback(async (next: boolean) => {
    setBiometricsLock(next);
    await setBiometricsEnabled(next);
  }, []);

  return (
    <SettingsSubPage title={t('settings.privacy')}>
      <View style={styles.container}>
        <View style={styles.section}>
          {Platform.OS !== 'web' && (
            <Row align="center" style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.md }}>
              <Icon name="lock" size={24} color={theme.colors.textPrimary} style={{ marginRight: spacing.md }} />
              <Stack style={{ flex: 1 }}>
                <AppText variant="body">{t('settings.biometricLock', 'App lock')}</AppText>
                <AppText variant="caption" color={theme.colors.textSecondary}>
                  {t('settings.biometricLockDescription', 'Require Face ID/Touch ID to open the app')}
                </AppText>
              </Stack>
              <Switch value={biometricsLock} onValueChange={handleToggleBiometrics} />
            </Row>
          )}

          <Row align="center" style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.md }}>
            <Icon name="ShieldIcon" size={24} color={theme.colors.textPrimary} style={{ marginRight: spacing.md }} />
            <Stack style={{ flex: 1 }}>
              <AppText variant="body">{t('settings.privateProfile')}</AppText>
              <AppText variant="caption" color={theme.colors.textSecondary}>{t('settings.privateProfileDescription')}</AppText>
            </Stack>
            <Switch value={privateProfile} onValueChange={setPrivateProfile} />
          </Row>

          <Row align="center" style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.md }}>
            <Icon name="EyeIcon" size={24} color={theme.colors.textPrimary} style={{ marginRight: spacing.md }} />
            <Stack style={{ flex: 1 }}>
              <AppText variant="body">{t('settings.showActivity')}</AppText>
              <AppText variant="caption" color={theme.colors.textSecondary}>{t('settings.showActivityDescription')}</AppText>
            </Stack>
            <Switch value={showActivity} onValueChange={setShowActivity} />
          </Row>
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
});
