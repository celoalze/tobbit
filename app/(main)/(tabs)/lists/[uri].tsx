import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { ListDetailScreen } from '@/features/lists/screens/ListDetailScreen';

export default function YouListDetailRoute() {
    const { uri } = useLocalSearchParams<{ uri: string }>();
    const decodedUri = decodeURIComponent(uri as string);

    return <ListDetailScreen uri={decodedUri} />;
}
