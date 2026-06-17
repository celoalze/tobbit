import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { ListDetailScreen } from '@/features/lists/screens/ListDetailScreen';

export default function ProfileListDetailRoute() {
    const { handle, rkey } = useLocalSearchParams<{ handle: string; rkey: string }>();

    return <ListDetailScreen actor={handle} rkey={rkey} />;
}
