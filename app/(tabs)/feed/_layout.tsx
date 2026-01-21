import { Stack } from 'expo-router';
import { useAppTheme } from '@/core/hooks/useAppTheme';

export default function FeedStackLayout() {
    const { theme } = useAppTheme();
    return (
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.background } }}>
            {/* Auto-discover routes */}
        </Stack>
    );
}
