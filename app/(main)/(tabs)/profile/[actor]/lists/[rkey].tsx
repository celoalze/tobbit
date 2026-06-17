import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { ListDetailScreen } from '@/features/lists/screens/ListDetailScreen';

export default function ProfileListDetailRoute() {
    const { actor, rkey } = useLocalSearchParams<{ actor: string; rkey: string }>();

    return <ListDetailScreen actor={actor} rkey={rkey} />;
}
