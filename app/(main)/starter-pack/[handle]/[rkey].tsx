import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { Screen } from '@/design/components/navigation';
import { useTheme } from '@/design/theme';
import StarterPackDetail from '@/features/profile/components/starter-pack/StarterPackDetail';
import { useSession } from '@/core/state/session';

export default function StarterPackHandleScreen() {
    const { handle, rkey } = useLocalSearchParams<{ handle: string; rkey: string }>();
    const theme = useTheme();
    const { api } = useSession();

    const [did, setDid] = React.useState<string | null>(null);
    const [loading, setLoading] = React.useState(true);

    React.useEffect(() => {
        const run = async () => {
            if (!handle || !rkey || !api) return;
            setLoading(true);
            try {
                if ((handle as string).startsWith('did:')) {
                    setDid(handle as string);
                } else {
                    const res = await api.resolveHandle({ handle: handle as string });
                    setDid(res.data.did);
                }
            } catch (e) {
                console.warn('Failed to resolve handle', e);
            } finally {
                setLoading(false);
            }
        };
        run();
    }, [api, handle, rkey]);

    if (!handle || !rkey) return null;

    if (loading || !did) {
        return (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.background }}>
                <ActivityIndicator color={theme.colors.primary} />
            </View>
        );
    }

    const starterPackUri = `at://${did}/app.bsky.graph.starterpack/${rkey}`;

    return (
        <Screen noPadding style={{ backgroundColor: theme.colors.background }}>
            <StarterPackDetail starterPackUri={starterPackUri} />
        </Screen>
    );
}
