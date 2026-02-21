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

export default function EmailSettingsScreen() {
  const { t } = useTranslation();
  const { agent, session } = useSession();
  const { showSnackbar } = useSnackbar();

  const [email, setEmail] = React.useState(session?.email || '');
  const [token, setToken] = React.useState('');
  const [tokenRequired, setTokenRequired] = React.useState<boolean | null>(null);
  const [emailAuthFactor, setEmailAuthFactor] = React.useState(false);
  const [isRequesting, setIsRequesting] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);

  const requestToken = async () => {
    if (!agent) return;
    setIsRequesting(true);
    try {
      const res = await agent.com.atproto.server.requestEmailUpdate();
      setTokenRequired(res.data.tokenRequired);
      showSnackbar({
        message: res.data.tokenRequired
          ? t('settings.emailTokenSent')
          : t('settings.emailTokenNotRequired'),
      });
    } catch (e) {
      console.error('[EmailSettings] requestEmailUpdate failed', e);
      showSnackbar({ message: t('common.error') });
    } finally {
      setIsRequesting(false);
    }
  };

  const updateEmail = async () => {
    if (!agent) return;
    if (!email.trim()) {
      showSnackbar({ message: t('settings.emailRequired') });
      return;
    }
    if (tokenRequired && !token.trim()) {
      showSnackbar({ message: t('settings.emailTokenRequired') });
      return;
    }
    setIsSaving(true);
    try {
      await agent.com.atproto.server.updateEmail({
        email: email.trim(),
        token: tokenRequired ? token.trim() : undefined,
        emailAuthFactor,
      });
      showSnackbar({ message: t('settings.emailUpdated') });
      setToken('');
      setTokenRequired(null);
    } catch (e) {
      console.error('[EmailSettings] updateEmail failed', e);
      showSnackbar({ message: t('common.error') });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <SettingsSubPage title={t('settings.emailSettings')} contentStyle={{ paddingBottom: spacing.xl }}>
      <Stack gap="md">
        <List.Section bottomSpacing="xl">
          <List.Subheader>{t('settings.emailSettings')}</List.Subheader>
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
          <List.Item
            title={t('settings.emailAuthFactor')}
            description={t('settings.emailAuthFactorDescription')}
            right={<List.Switch value={emailAuthFactor} onValueChange={setEmailAuthFactor} />}
          />
          <View style={styles.actions}>
            <Button
              label={isRequesting ? t('common.sending') : t('settings.sendEmailToken')}
              onPress={requestToken}
              disabled={isRequesting}
              loading={isRequesting}
              fullWidth
              variant="outline"
            />
          </View>
        </List.Section>

        <List.Section bottomSpacing="xl">
          <List.Subheader>{t('settings.updateEmail')}</List.Subheader>
          {tokenRequired && (
            <View style={styles.form}>
              <TextField
                label={t('settings.resetToken')}
                value={token}
                onChangeText={setToken}
                autoCapitalize="none"
                placeholder={t('settings.resetTokenPlaceholder')}
              />
            </View>
          )}
          <View style={styles.actions}>
            <Button
              label={isSaving ? t('common.saving') : t('settings.saveEmail')}
              onPress={updateEmail}
              disabled={isSaving}
              loading={isSaving}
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
