import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { TextField } from '@/design/components';

import { useSession } from '@/core/state/session'; // Fix import path alias
import { APP_NAME, DEFAULT_PDS } from '@/core/config';
import { Screen } from '@/design/components/navigation';
import { Stack } from '@/design/components/lists';
import { AppText } from '@/design/components/typography/AppText';
import { Button } from '@/design/components/buttons';
import { useTheme } from '@/design/theme';
import { spacing } from '@/design/tokens/spacing';
import { useTranslation } from 'react-i18next';

const LoginScreen = () => {
  const { login } = useSession();
  const router = useRouter();
  const theme = useTheme();
  const { t } = useTranslation();

  const [handle, setHandle] = useState('');
  const [password, setPassword] = useState('');
  const [serviceUrl, setServiceUrl] = useState(DEFAULT_PDS);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async () => {
    setLoading(true);
    setError('');
    try {
      await login(handle, password, serviceUrl);
      router.replace('/(main)/(tabs)/inbox');
    } catch (e) {
      setError(t('auth.loginError'));
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen
      scrollable
      safeAreaEdges={['top', 'bottom', 'left', 'right']}
      style={{ justifyContent: 'center' }}
    >
      <Stack gap="xl" style={{ maxWidth: 400, width: '100%', alignSelf: 'center', paddingVertical: spacing.xl }}>
        <Stack gap="md" align="center">
          {/* Could add Logo here */}
          <AppText variant="h1" align="center" color={theme.colors.primary}>{APP_NAME}</AppText>
          <AppText variant="body" align="center" color={theme.colors.textSecondary}>
            {t('auth.enterAccount')}
          </AppText>
        </Stack>

        <Stack gap="md">
          <TextField
            label={t('auth.handleOrEmail')}
            value={handle}
            onChangeText={setHandle}
            autoCapitalize="none"
            keyboardType="email-address"
            variant="outlined"
          />
          <TextField
            label={t('auth.password')}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            variant="outlined"
          />
          
          <Button 
            variant="ghost" 
            label={showAdvanced ? t('auth.hideAdvanced') : t('auth.showAdvanced')} 
            onPress={() => setShowAdvanced(!showAdvanced)} 
            size="sm"
          />

          {showAdvanced && (
             <TextField
              label={t('auth.serviceUrl')}
              value={serviceUrl}
              onChangeText={setServiceUrl}
              autoCapitalize="none"
              keyboardType="url"
              variant="outlined"
              placeholder={DEFAULT_PDS || undefined}
            />
          )}
        </Stack>

        {error ? (
          <AppText color={theme.colors.error} align="center">{error}</AppText>
        ) : null}

        <Button
          variant="primary"
          size="lg"
          label={loading ? t('common.loading') : t('auth.login')}
          onPress={handleLogin}
          loading={loading}
          disabled={loading || !handle || !password}
          fullWidth
        />
      </Stack>
    </Screen>
  );
};

export default LoginScreen;
