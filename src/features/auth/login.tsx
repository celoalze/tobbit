import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { TextInput } from '@/design/components/inputs';

import { useSession } from '@/core/state/session'; // Fix import path alias
import { APP_NAME, DEFAULT_PDS } from '@/core/config';
import { Screen } from '@/design/components/navigation';
import { Stack } from '@/design/components/lists';
import { AppText } from '@/design/components/typography/AppText';
import { Button } from '@/design/components/buttons';
import { useTheme } from '@/design/theme';
import { spacing } from '@/design/tokens/spacing';

const LoginScreen = () => {
  const { login } = useSession();
  const router = useRouter();
  const theme = useTheme();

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
      setError('Invalid credentials. Please try again.');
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
            Sign in to your account
          </AppText>
        </Stack>

        <Stack gap="md">
          <TextInput
            label="Handle or Email"
            value={handle}
            onChangeText={setHandle}
            autoCapitalize="none"
            keyboardType="email-address"
            mode="outlined"
          />
          <TextInput
            label="App Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            mode="outlined"
          />
          
          <Button 
            variant="ghost" 
            label={showAdvanced ? "Hide Advanced Options" : "Advanced Options"} 
            onPress={() => setShowAdvanced(!showAdvanced)} 
            size="sm"
          />

          {showAdvanced && (
             <TextInput
              label="Service URL (PDS)"
              value={serviceUrl}
              onChangeText={setServiceUrl}
              autoCapitalize="none"
              keyboardType="url"
              mode="outlined"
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
          label={loading ? "Logging in..." : "Login"}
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
