import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/core/state/session';
import { Chip } from '@/design/components/chips';

interface ListChipProps {
    uri: string;
    selected: boolean;
    onPress: () => void;
}

export const ListChip = ({ uri, selected, onPress }: ListChipProps) => {
    const { agent } = useSession();

    // Determine type
    const isList = uri.includes('app.bsky.graph.list');

    const { data: info } = useQuery({
        queryKey: ['list-info', uri],
        queryFn: async () => {
            if (!agent) return null;
            if (isList) {
                const res = await agent.app.bsky.graph.getList({ list: uri, limit: 1 });
                return res.data.list;
            }
            // Handle feed generators if needed later
            // const res = await agent.app.bsky.feed.getFeedGenerator({ feed: uri });
            // return res.data.view;
            return null;
        },
        enabled: !!agent && isList,
    });

    if (!info) return null;

    return (
        <Chip
            selected={selected}
            onPress={onPress}
        >
            {info.name}
        </Chip>
    );
};
