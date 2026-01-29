import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { Screen } from '@/design/components/navigation';
import { useTheme } from '@/design/theme';
import StarterPackDetail from '@/features/profile/components/starter-pack/StarterPackDetail';
import { parseStarterPackUri } from '@/features/profile/components/starter-pack/utils';
import { useSession } from '@/core/state/session';
import { queryClient } from '@/core/state/queryClient';
import { upsertProfileCache } from '@/core/state/profileCache';
import { AppBskyActorDefs } from '@atproto/api';

export default function StarterPackLegacyScreen() {
    const { uri } = useLocalSearchParams<{ uri: string }>();
    const theme = useTheme();
    const router = useRouter();
    const { api } = useSession();

    if (!uri) {
        return null;
    }

    const decodedUri = decodeURIComponent(uri as string);
    const parsed = parseStarterPackUri(decodedUri);
    const [redirected, setRedirected] = React.useState(false);

    React.useEffect(() => {
        const run = async () => {
            if (!parsed || !api) return;
            try {
                const cached = queryClient.getQueryData(['profile', parsed.did]) as AppBskyActorDefs.ProfileView | undefined;
                const cachedHandle = cached?.handle;
                if (cachedHandle) {
                    setRedirected(true);
                    router.replace(`/starter-pack/${encodeURIComponent(cachedHandle)}/${encodeURIComponent(parsed.rkey)}`);
                    return;
                }

                const { data } = await api.getProfile({ actor: parsed.did });
                if (data?.handle) {
                    upsertProfileCache(data);
                    setRedirected(true);
                    router.replace(`/starter-pack/${encodeURIComponent(data.handle)}/${encodeURIComponent(parsed.rkey)}`);
                }
            } catch (e) {
                console.warn('Failed to resolve starter pack handle', e);
            }
        };
        run();
    }, [api, parsed?.did, parsed?.rkey, router]);

    if (parsed && !redirected) {
        return (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.background }}>
                <ActivityIndicator color={theme.colors.primary} />
            </View>
        );
    }

    return (
        <Screen noPadding style={{ backgroundColor: theme.colors.background }}>
            <StarterPackDetail starterPackUri={decodedUri} />
        </Screen>
    );
}
