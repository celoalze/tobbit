import React, { useEffect } from 'react';
import { StyleSheet, Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { useRouter } from 'expo-router';
import { Screen } from '@/design/components/navigation/Screen';
import { Spinner } from '@/design/components/progress';
import { AppText } from '@/design/components/typography';
import { spacing } from '@/design/tokens/spacing';
import { resumeOAuthFlow } from '@/core/api/oauth';
import { DEFAULT_PDS, PUBLIC_PDS, getOAuthEndpoints } from "@/core/config";
import { useSession } from '@/core/state/session';

const OAUTH_CHANNEL = 'tobbit-oauth';
const OAUTH_STORAGE_KEY = 'tobbit-oauth-result-v1';
const OAUTH_SERVICE_KEY = 'tobbit-oauth-service-v1';

const styles = StyleSheet.create({
    container: {
        justifyContent: 'center',
        alignItems: 'center',
        padding: spacing.xl,
    },
    text: {
        marginTop: spacing.md,
        textAlign: 'center',
    }
});

export default function OAuthCallback() {
    const [status, setStatus] = React.useState("Finalizing login...");
    const router = useRouter();
    const { completeOAuth } = useSession();

    useEffect(() => {
        // 1. Try standard Expo method (Popup flow)
        WebBrowser.maybeCompleteAuthSession();

        // 2. Fallback: Check if we are in a lost popup / redirect context
        const notifyMainWindow = (url: string, serviceUrl?: string | null) => {
            if (typeof window === 'undefined') {
                return false;
            }

            if ('BroadcastChannel' in window) {
                const channel = new BroadcastChannel(OAUTH_CHANNEL);
                channel.postMessage({ type: 'oauth', url, serviceUrl });
                channel.close();
                return true;
            }

            try {
                (window as any).localStorage?.setItem(
                    OAUTH_STORAGE_KEY,
                    JSON.stringify({ url, serviceUrl, ts: Date.now() })
                );
                return true;
            } catch (e) {
                console.warn('Failed to notify main window via storage', e);
            }

            return false;
        };

        const checkFallback = async () => {
            if (Platform.OS === 'web' && typeof window !== 'undefined') {
                const hasCode = window.location.search.includes('code');
                const hasOpener = !!window.opener;

                if (hasOpener) {
                    // Standard popup flow fallback
                    const url = window.location.href;
                    window.opener.postMessage({ type: "expo-auth-session", url }, window.location.origin);
                    setStatus("Signaling complete. Closing...");
                    setTimeout(() => window.close(), 1000);
                } else if (hasCode) {
                    // Redirect flow (Opener lost or blocked). Notify main window and close.
                    const url = window.location.href;
                    const storedServiceUrl = (window as any).localStorage?.getItem(OAUTH_SERVICE_KEY);
                    const notified = notifyMainWindow(url, storedServiceUrl);
                    if (notified) {
                        setStatus("Login complete. Closing...");
                        setTimeout(() => window.close(), 1000);
                        return;
                    }

                    setStatus("Resuming session locally...");
                    try {
                        const service = storedServiceUrl || DEFAULT_PDS || PUBLIC_PDS;
                        const endpoints = getOAuthEndpoints(service);
                        const token = await resumeOAuthFlow(url, endpoints.tokenEndpoint);
                        const did = token.sub;
                        if (!did) {
                            throw new Error("No DID (sub) in token response");
                        }
                        await completeOAuth(token);
                        setStatus("Login successful! Redirecting...");
                        router.replace('/(main)/(tabs)/inbox');
                    } catch (e: any) {
                        console.error("Resume failed", e);
                        setStatus(`Login failed: ${e.message}`);
                    }
                } else {
                    setStatus("No auth code found.");
                }
            }
        };

        checkFallback();
    }, []);

    return (
        <Screen style={styles.container}>
            <Spinner />
            <AppText variant="body" style={styles.text}>
                {status}
            </AppText>
            <AppText variant="captionMuted" style={{ marginTop: 20 }}>
                {Platform.OS === 'web' && typeof window !== 'undefined' ? (window.location.search.includes('code') ? 'Auth Code received' : 'No Auth Code') : ''}
            </AppText>
        </Screen>
    );
}
