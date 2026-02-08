import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { View, StyleSheet, KeyboardAvoidingView, Platform, Dimensions, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/design/theme';
import { useSession } from '@/core/state/session';
import { TextField } from '@/design/components';
import { AppText } from '@/design/components/typography/AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StorageService } from '@/core/services/StorageService';
import { resumeOAuthFlow } from '@/core/api/oauth';
import { DEFAULT_PDS, PUBLIC_PDS, getOAuthEndpoints } from '@/core/config';
import { fontSize } from '@/design/tokens/typography';

const { width } = Dimensions.get('window');
const OAUTH_CHANNEL = 'tobbit-oauth';
const OAUTH_STORAGE_KEY = 'tobbit-oauth-result-v1';
const OAUTH_SERVICE_KEY = 'tobbit-oauth-service-v1';
const LAST_SERVICE_URL_KEY = 'tobbit-last-service-url-v1';

const LoginScreen = () => {
  const { login, loginOAuth, completeOAuth } = useSession();
  const router = useRouter();
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const oauthHandledRef = React.useRef(false);

  const [handle, setHandle] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [serviceUrl, setServiceUrl] = useState(DEFAULT_PDS);
  const [showAdvanced, setShowAdvanced] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') {
      return;
    }

    let isActive = true;
    const handleUrl = async (url: string, oauthServiceUrl?: string | null) => {
      if (!isActive || oauthHandledRef.current) {
        return;
      }
      oauthHandledRef.current = true;
      setLoading(true);
      setError('');
      try {
        const service = oauthServiceUrl || serviceUrl || DEFAULT_PDS || PUBLIC_PDS;
        const endpoints = getOAuthEndpoints(service);
        const token = await resumeOAuthFlow(url, endpoints.tokenEndpoint);
        await completeOAuth(token);
        router.replace('/(main)/(tabs)/inbox');
      } catch (e: any) {
        console.error('OAuth resume failed:', e);
        const msg = e.message || e.toString();
        setError(`OAuth failed: ${msg}`);
      } finally {
        if (isActive) {
          setLoading(false);
        }
      }
    };

    let channel: BroadcastChannel | null = null;
    if ('BroadcastChannel' in window) {
      channel = new BroadcastChannel(OAUTH_CHANNEL);
      channel.onmessage = (event) => {
        if (event?.data?.type === 'oauth' && event.data.url) {
          handleUrl(event.data.url, event.data.serviceUrl);
        }
      };
    }

    const storageHandler = (event: StorageEvent) => {
      if (event.key !== OAUTH_STORAGE_KEY || !event.newValue) {
        return;
      }
      try {
        const data = JSON.parse(event.newValue);
        if (data?.url) {
          handleUrl(data.url, data.serviceUrl);
        }
      } catch (e) {
        console.warn('Failed to parse OAuth storage payload', e);
      } finally {
        window.localStorage?.removeItem(OAUTH_STORAGE_KEY);
      }
    };

    window.addEventListener('storage', storageHandler);

    const existing = window.localStorage?.getItem(OAUTH_STORAGE_KEY);
    if (existing) {
      try {
        const data = JSON.parse(existing);
        if (data?.url) {
          handleUrl(data.url, data.serviceUrl);
        }
      } catch (e) {
        console.warn('Failed to parse pending OAuth payload', e);
      } finally {
        window.localStorage?.removeItem(OAUTH_STORAGE_KEY);
      }
    }

    return () => {
      isActive = false;
      if (channel) {
        channel.close();
      }
      window.removeEventListener('storage', storageHandler);
    };
  }, [completeOAuth, router, serviceUrl]);

  useEffect(() => {
    let isMounted = true;
    const loadLastServiceUrl = async () => {
      try {
        const stored = await StorageService.general.getItem(LAST_SERVICE_URL_KEY);
        if (stored && isMounted) {
          setServiceUrl(stored);
        }
      } catch {
        // ignore storage errors
      }
    };
    void loadLastServiceUrl();
    return () => {
      isMounted = false;
    };
  }, []);

  const validateServiceUrl = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) {
      return t('auth.serviceUrlRequired', 'Service URL is required.');
    }
    try {
      const parsed = new URL(trimmed);
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        return t('auth.serviceUrlInvalid', 'Service URL must be http or https.');
      }
    } catch {
      return t('auth.serviceUrlInvalid', 'Service URL is invalid.');
    }
    return null;
  };

  const handleLogin = async () => {
    setLoading(true);
    setError('');
    try {
      const finalHandle = handle.trim();
      const urlError = validateServiceUrl(serviceUrl);
      if (urlError) {
        setError(urlError);
        return;
      }
      await StorageService.general.setItem(LAST_SERVICE_URL_KEY, serviceUrl.trim());
      await login(finalHandle, password.trim(), serviceUrl.trim());
      router.replace('/(main)/(tabs)/inbox');
    } catch (e: any) {
      console.error(e);
      const msg = e.message || e.toString();
      setError(msg || t('auth.loginError', 'Invalid credentials'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background, paddingTop: insets.top }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.contentContainer}
      >
        <View style={styles.card}>

          <AppText variant="h3" style={[styles.headerTitle, { color: theme.colors.textPrimary }]}>
            {t('auth.enterAccount', 'Log in with your account')}
          </AppText>

          <TextField
            placeholder={t('auth.handleOrEmail', 'Username, email or phone')}
            value={handle}
            onChangeText={setHandle}
            autoCapitalize="none"
            keyboardType="email-address"
            variant="filled"
            containerStyle={styles.inputContainer}
            fieldStyle={{ borderRadius: 100, backgroundColor: theme.colors.surface }}
          />

          <TextField
            placeholder={t('auth.password', 'Password')}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            variant="filled"
            containerStyle={styles.inputContainer}
            fieldStyle={{ borderRadius: 100, backgroundColor: theme.colors.surface }}
          />

          <TouchableOpacity onPress={() => setShowAdvanced(!showAdvanced)} style={{ marginBottom: 12, alignSelf: 'flex-start' }}>
            <AppText style={{ color: theme.colors.primary }}>{showAdvanced ? t('auth.hideAdvanced', 'Hide Advanced') : t('auth.showAdvanced', 'Show Advanced')}</AppText>
          </TouchableOpacity>

          {showAdvanced && (
            <TextField
              placeholder={t('auth.serviceUrl', 'Service URL')}
              value={serviceUrl}
              onChangeText={setServiceUrl}
              autoCapitalize="none"
              variant="filled"
              containerStyle={styles.inputContainer}
              fieldStyle={{ borderRadius: 100, backgroundColor: theme.colors.surface }}
            />
          )}

          <TouchableOpacity
            style={[styles.loginButton, { backgroundColor: theme.colors.primary }]}
            onPress={handleLogin}
            disabled={loading || !handle || !password}
          >
            {loading ? (
              <ActivityIndicator color={theme.colors.onPrimary} />
            ) : (
              <AppText variant="body" style={[styles.loginButtonText, { color: theme.colors.onPrimary }]}>
                {t('auth.login', 'Log In')}
              </AppText>
            )}
          </TouchableOpacity>

          {error ? (
            <AppText variant="caption" style={[styles.errorText, { color: theme.colors.error }]}>
              {error}
            </AppText>
          ) : null}

          <TouchableOpacity style={styles.forgotPassword}>
            <AppText variant="caption" style={[styles.forgotPasswordText, { color: theme.colors.primary }]}>
              {t('auth.forgotPassword', 'Forgot password?')}
            </AppText>
          </TouchableOpacity>

          <View style={styles.dividerContainer}>
            <View style={[styles.dividerLine, { backgroundColor: theme.colors.outlineVariant || '#333' }]} />
            <AppText variant="caption" style={[styles.orText, { color: theme.colors.textSecondary }]}>
              {t('common.or', 'or')}
            </AppText>
            <View style={[styles.dividerLine, { backgroundColor: theme.colors.outlineVariant || '#333' }]} />
          </View>

          <TouchableOpacity
            style={[styles.oauthButton, { borderColor: theme.colors.outlineVariant || '#333' }]}
            onPress={async () => {
              try {
                setLoading(true);
                if (Platform.OS === 'web') {
                  const urlError = validateServiceUrl(serviceUrl);
                  if (urlError) {
                    setError(urlError);
                    setLoading(false);
                    return;
                  }
                  if (typeof window !== 'undefined') {
                    window.localStorage?.setItem(
                      OAUTH_SERVICE_KEY,
                      serviceUrl || DEFAULT_PDS || ''
                    );
                    await StorageService.general.setItem(LAST_SERVICE_URL_KEY, serviceUrl.trim());
                  }
                  void loginOAuth(serviceUrl)
                    .then(() => {
                      if (!oauthHandledRef.current) {
                        oauthHandledRef.current = true;
                        router.replace('/(main)/(tabs)/inbox');
                      }
                    })
                    .catch((e: any) => {
                      console.error('OAuth Error:', e);
                      setError(`OAuth failed: ${e.message || e}`);
                      setLoading(false);
                    });
                } else {
                  const urlError = validateServiceUrl(serviceUrl);
                  if (urlError) {
                    setError(urlError);
                    setLoading(false);
                    return;
                  }
                  await StorageService.general.setItem(LAST_SERVICE_URL_KEY, serviceUrl.trim());
                  await loginOAuth(serviceUrl);
                  router.replace('/(main)/(tabs)/inbox');
                  setLoading(false);
                }
              } catch (e: any) {
                console.error('OAuth Error:', e);
                setError(`OAuth failed: ${e.message || e}`);
                setLoading(false);
              } finally {
                if (Platform.OS !== 'web') {
                  setLoading(false);
                }
              }
            }}
          >
            <Image
              source={require('../../assets/images/icon.png')}
              style={{ width: 24, height: 24, marginRight: 12 }}
              contentFit="contain"
            />
            <AppText variant="body" style={[styles.oauthButtonText, { color: theme.colors.textPrimary }]}>
              {t('auth.loginWithBluesky', 'Continue with OAuth')}
            </AppText>
            <AppText style={[styles.arrow, { color: theme.colors.textSecondary, fontSize: fontSize.xl }]}>›</AppText>
          </TouchableOpacity>

        </View>
      </KeyboardAvoidingView>

      <View style={styles.footer}>
        <View style={[styles.qrContainer, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outlineVariant || '#333' }]}>
          <Image
            source={require('../../assets/images/icon.png')}
            style={styles.qrCode}
          />
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  contentContainer: {
    width: '100%',
    maxWidth: 400,
    alignItems: 'center',
    padding: 20,
    zIndex: 10,
  },
  card: {
    backgroundColor: 'transparent',
    width: '100%',
    alignItems: 'center',
  },
  headerTitle: {
    fontWeight: '600',
    marginBottom: 32,
    textAlign: 'center',
  },
  inputContainer: {
    width: '100%',
    marginBottom: 12,
  },
  loginButton: {
    width: '100%',
    height: 56,
    borderRadius: 100,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 12,
  },
  loginButtonText: {
    fontWeight: '700',
  },
  errorText: {
    marginTop: 16,
    textAlign: 'center',
  },
  forgotPassword: {
    marginTop: 20,
  },
  forgotPasswordText: {
    fontWeight: '600',
  },
  dividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    marginVertical: 32,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  orText: {
    marginHorizontal: 16,
  },
  oauthButton: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    height: 64,
    backgroundColor: 'transparent',
    borderRadius: 100,
    borderWidth: 1,
    paddingHorizontal: 20,
  },
  oauthButtonText: {
    fontWeight: '600',
    flex: 1,
  },
  arrow: {
    fontWeight: '400',
  },
  footer: {
    position: 'absolute',
    bottom: 48,
    right: 48,
  },
  qrContainer: {
    padding: 12,
    borderRadius: 100,
    borderWidth: 1,
  },
  qrCode: {
    width: 48,
    height: 48,
    borderRadius: 8,
  }
});

export default LoginScreen;
