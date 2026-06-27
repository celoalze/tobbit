import { QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { useRouter, useSegments } from "expo-router";
import * as ExpoSplashScreen from "expo-splash-screen";
import React, { useEffect, useState } from "react";
import { ObserveRoot, useObserve, Observe } from "expo-observe";
import { I18nextProvider } from "react-i18next";
import { useColorScheme } from "react-native";
import { Platform } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { queryClient } from "@/core/state/queryClient";
import { SessionProvider, useSession } from "@/core/state/session";
import { ThemeProvider } from "@/core/contexts/ThemeContext";
import { LayoutProvider } from "@/core/contexts/LayoutContext";
import { ResponsiveLayout } from "@/layout/ResponsiveLayout";
import { ComposerProvider } from "@/core/contexts/ComposerContext";
import i18n from "@/languages";
import { PUBLIC_ROUTES } from '@/core/config';
import { AuthModalProvider } from '@/core/state/auth-modal';
import { LoginModal, BiometricGuard } from '@/features/auth';
import { SplashScreen } from "@/design/components/feedback/SplashScreen";
import { SnackbarProvider } from "@/design/components/snackbar";
import { LightboxProvider, LightboxOverlay } from "@/features/lightbox";
import { ErrorBoundary } from "@/design/components";
import { SpeedInsights } from "@vercel/speed-insights/react";
import { ComposerHost } from "@/features/composer";


// Prevent the splash screen from auto hiding while we load resources.
ExpoSplashScreen.preventAutoHideAsync();

function RootLayout() {
  const colorScheme = useColorScheme();
  const [showSplash, setShowSplash] = useState(true);
  const { markInteractive } = useObserve();

  useEffect(() => {
    if (__DEV__) {
      Observe.configure({ dispatchInDebug: true });
    }
  }, []);

  const [loaded] = useFonts({
    SpaceMono: require("../assets/fonts/SpaceMono-Regular.ttf"),
  });

  useEffect(() => {
    // SystemUI.setBackgroundColorAsync será chamado dentro do ThemeProvider
  }, [colorScheme]);



  React.useEffect(() => {
    // Hide expo splash when resources and theme ready.
    if (loaded) {
      ExpoSplashScreen.hideAsync();
    }
  }, [loaded]);

  if (!loaded) {
    return null; // Keep splash until fonts loaded
  }

  const handleSplashFinish = () => {
    setShowSplash(false);
    markInteractive();
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SessionProvider>
        <QueryClientProvider client={queryClient}>
          <I18nextProvider i18n={i18n}>
            <ThemeProvider>
              <SafeAreaProvider>
                <SnackbarProvider>
                  <LightboxProvider>
                    <LayoutProvider>
                      <ComposerProvider>
                        <AuthModalProvider>
                          <ErrorBoundary>
                            <BiometricGuard>
                              {/* Custom Splash Screen */}
                              {showSplash && <SplashScreen onFinish={handleSplashFinish} minimumDuration={300} />}
                              {/* ResponsiveLayout now renders Slot directly */}
                              <ResponsiveLayout />
                              <ComposerHost />
                              {Platform.OS === "web" && <SpeedInsights />}
                              <LoginModal />
                              <AuthGuard />
                              <LightboxOverlay />
                            </BiometricGuard>
                          </ErrorBoundary>
                        </AuthModalProvider>
                      </ComposerProvider>
                    </LayoutProvider>
                  </LightboxProvider>
                </SnackbarProvider>
              </SafeAreaProvider>
            </ThemeProvider>
          </I18nextProvider>
        </QueryClientProvider>
      </SessionProvider>
    </GestureHandlerRootView>
  );
}

/**
 * AuthGuard - Handles authentication redirects
 * Runs alongside ResponsiveLayout without wrapping it
 */
function AuthGuard() {
  const { session, loading } = useSession();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;

    const inAuthGroup = segments[0] === "(auth)";

    if (session && inAuthGroup) {
      router.replace("/(main)/(tabs)/inbox");
    } else if (!session && !inAuthGroup) {
      // Check if the current route is public
      const isPublicPath = segments.some(segment => PUBLIC_ROUTES.includes(segment));

      // Permitir acesso à raiz do main/tabs também para redirecionar corretamente
      const isMainRoot = segments.length === 1 && (segments[0] as string) === "(main)";
      const isTabsRoot = segments.length === 2 && (segments[0] as string) === "(main)" && (segments[1] as string) === "(tabs)";

      if (!isPublicPath && !isMainRoot && !isTabsRoot) {
        router.replace("/(auth)/login");
      }
    }
  }, [session, loading, segments, router]);

  // This component doesn't render anything, just handles redirects
  return null;
}

export default ObserveRoot.wrap(RootLayout);
