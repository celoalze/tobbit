import React, { useEffect, useState } from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { useSession } from '@/core/state/session';
import { AppText } from '@/design/components/typography/AppText';
import { Button } from '@/design/components/buttons';
import { useTheme } from '@/design/theme';
import { Icon } from '@/design/components/icons';
import { getBiometricsEnabled } from '@/core/sync/biometricPreference';
import { useTranslation } from 'react-i18next';

export function BiometricGuard({ children }: { children: React.ReactNode }) {
  const { session, loading } = useSession();
  const theme = useTheme();
  const { t } = useTranslation();
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [isSupported, setIsSupported] = useState(false);
  const [authFailed, setAuthFailed] = useState(false);
  const [biometricsEnabled, setBiometricsEnabledState] = useState<boolean | null>(null);

  // Check hardware support once
  useEffect(() => {
    (async () => {
      if (Platform.OS === 'web') {
        setIsSupported(false);
        setIsUnlocked(true);
        setBiometricsEnabledState(false);
        return;
      }
      const compatible = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      setIsSupported(compatible && enrolled);
      const enabled = await getBiometricsEnabled();
      setBiometricsEnabledState(enabled);
    })();
  }, []);

  const authenticate = async () => {
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: t('auth.unlockPrompt'),
        fallbackLabel: t('auth.enterPassword'),
        disableDeviceFallback: false,
      });
      
      if (result.success) {
        setIsUnlocked(true);
        setAuthFailed(false);
      } else {
        setAuthFailed(true);
      }
    } catch (e) {
      console.warn('Biometric auth error', e);
      // Fallback to unlocked if error occurs to prevent lockout (or handle strictly)
      // For now, let's keep it strict but allow retry
      setAuthFailed(true);
    }
  };

  // Trigger auth when session loads and biometrics supported
  useEffect(() => {
    if (loading) return;

    if (!session) {
      // No session, no need to lock
      setIsUnlocked(true);
      return;
    }

    if (biometricsEnabled === false) {
      setIsUnlocked(true);
      setAuthFailed(false);
      return;
    }

    if (session && isSupported && biometricsEnabled === true && !isUnlocked && !authFailed) {
      authenticate();
    } else if (!isSupported) {
       // If hardware not supported, just unlock
       setIsUnlocked(true);
    }
  }, [session, loading, isSupported, isUnlocked, authFailed, biometricsEnabled]);

  // If loading or unlocked, show children (or loading state)
  // We wait for session loading to finish before deciding
  if (loading) {
      return null; // Or a splash screen
  }

  if (session && isSupported && biometricsEnabled === true && !isUnlocked) {
      return (
          <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
              <Icon name="fingerprint" size={64} color={theme.colors.primary} />
              <View style={{ height: 20 }} />
              <AppText variant="h2" align="center">{t('auth.lockedTitle')}</AppText>
              <AppText variant="body" color={theme.colors.textSecondary} align="center" style={{ marginBottom: 30 }}>
                {t('auth.lockedMessage')}
              </AppText>
              
              <Button 
                label={t('auth.unlock')} 
                onPress={authenticate} 
                variant="primary" 
                size="lg"
              />
              {authFailed && (
                 <AppText color={theme.colors.error} style={{ marginTop: 20 }}>
                   {t('auth.authenticationFailed')}
                 </AppText>
              )}
          </View>
      );
  }

  return <>{children}</>;
}

const styles = StyleSheet.create({
    container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 }
});
