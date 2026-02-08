import React from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { useTheme } from '@/design/theme';
import { Icon } from '@/design/components/icons';
import { SettingsSubPage } from '@/features/settings/SettingsSubPage';
import { useTranslation } from 'react-i18next';
import { List } from '@/design/components';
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
        <List.Section bottomSpacing="xl">
          {Platform.OS !== 'web' && (
            <List.Item
              title={t('settings.biometricLock', 'App lock')}
              description={t('settings.biometricLockDescription', 'Require Face ID/Touch ID to open the app')}
              left={(props) => <Icon name="lock-closed" size={props.size} color={theme.colors.textPrimary} style={props.style} />}
              right={<List.Switch value={biometricsLock} onValueChange={handleToggleBiometrics} />}
            />
          )}

          <List.Item
            title={t('settings.privateProfile')}
            description={t('settings.privateProfileDescription')}
            left={(props) => <Icon name="shield" size={props.size} color={theme.colors.textPrimary} style={props.style} />}
            right={<List.Switch value={privateProfile} onValueChange={setPrivateProfile} />}
          />

          <List.Item
            title={t('settings.showActivity')}
            description={t('settings.showActivityDescription')}
            left={(props) => <Icon name="eye-show" size={props.size} color={theme.colors.textPrimary} style={props.style} />}
            right={<List.Switch value={showActivity} onValueChange={setShowActivity} />}
          />
        </List.Section>
      </View>
    </SettingsSubPage>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
