import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';

import { SettingsSubPage } from '@/features/settings/SettingsSubPage';
import { useSession } from '@/core/state/session';
import { List, Stack } from '@/design/components';
import { TextField } from '@/design/components';
import { Button } from '@/design/components/buttons';
import { useSnackbar } from '@/design/components/snackbar';
import { spacing } from '@/design/tokens/spacing';

export default function ChangePasswordSettingsScreen() {
  const { t } = useTranslation();
  const { agent, session } = useSession();
  const { showSnackbar } = useSnackbar();

  const [email, setEmail] = React.useState(session?.email || '');
  const [token, setToken] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [isRequesting, setIsRequesting] = React.useState(false);
  const [isResetting, setIsResetting] = React.useState(false);

  const requestReset = async () => {
    if (!agent) return;
    if (!email.trim()) {
      showSnackbar({ message: t('settings.emailRequired') });
      return;
    }
    setIsRequesting(true);
    try {
      await agent.com.atproto.server.requestPasswordReset({ email: email.trim() });
      showSnackbar({ message: t('settings.passwordResetSent') });
    } catch (e) {
      console.error('[ChangePassword] requestPasswordReset failed', e);
      showSnackbar({ message: t('common.error') });
    } finally {
      setIsRequesting(false);
    }
  };

  const resetPassword = async () => {
    if (!agent) return;
    if (!token.trim() || !password) {
      showSnackbar({ message: t('settings.passwordResetFields') });
      return;
    }
    if (password !== confirmPassword) {
      showSnackbar({ message: t('settings.passwordMismatch') });
      return;
    }
    setIsResetting(true);
    try {
      await agent.com.atproto.server.resetPassword({
        token: token.trim(),
        password,
      });
      showSnackbar({ message: t('settings.passwordUpdated') });
      setPassword('');
      setConfirmPassword('');
      setToken('');
    } catch (e) {
      console.error('[ChangePassword] resetPassword failed', e);
      showSnackbar({ message: t('common.error') });
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <SettingsSubPage title={t('settings.changePassword')} contentStyle={{ paddingBottom: spacing.xl }}>
      <Stack gap="md">
        <List.Section bottomSpacing="xl">
          <List.Subheader>{t('settings.passwordReset')}</List.Subheader>
          <View style={styles.form}>
            <TextField
              label={t('settings.email')}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="you@example.com"
            />
          </View>
          <View style={styles.actions}>
            <Button
              label={isRequesting ? t('common.sending') : t('settings.sendResetCode')}
              onPress={requestReset}
              disabled={isRequesting}
              loading={isRequesting}
              fullWidth
            />
          </View>
        </List.Section>

        <List.Section bottomSpacing="xl">
          <List.Subheader>{t('settings.enterResetCode')}</List.Subheader>
          <View style={styles.form}>
            <TextField
              label={t('settings.resetToken')}
              value={token}
              onChangeText={setToken}
              autoCapitalize="none"
              placeholder={t('settings.resetTokenPlaceholder')}
            />
            <TextField
              label={t('settings.newPassword')}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="********"
            />
            <TextField
              label={t('settings.confirmPassword')}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
              placeholder="********"
            />
          </View>
          <View style={styles.actions}>
            <Button
              label={isResetting ? t('common.saving') : t('settings.updatePassword')}
              onPress={resetPassword}
              disabled={isResetting}
              loading={isResetting}
              fullWidth
            />
          </View>
        </List.Section>
      </Stack>
    </SettingsSubPage>
  );
}

const styles = StyleSheet.create({
  form: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
  },
  actions: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
  },
});
