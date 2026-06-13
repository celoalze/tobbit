import { Stack } from 'expo-router';
import { useAppTheme } from '@/core/hooks/useAppTheme';
import React from 'react';

export default function MessagesStackLayout() {
    const { theme } = useAppTheme();
    return (
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.background } }}>
            {/* Auto-discover routes */}
        </Stack>
    );
}
