import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { AppBskyFeedDefs } from '@atproto/api';
import Composer from '@/features/composer/Composer';
import { useTheme } from '@/design/theme';
import { Screen } from '@/design/components/navigation';

export default function CreatePostScreen() {
    const router = useRouter();
    const theme = useTheme();
    const params = useLocalSearchParams<{
        replyToUri?: string;
        replyToCid?: string;
        quoteUri?: string;
        quoteCid?: string;
    }>();

    const [visible, setVisible] = useState(true);

    const handleClose = () => {
        setVisible(false);
        if (router.canGoBack()) {
            router.back();
        } else {
            router.push('/(main)/(tabs)/inbox');
        }
    };

    // Construct dummy objects for Composer if params exist
    const replyTo = (params.replyToUri && params.replyToCid) ? {
        post: { uri: params.replyToUri, cid: params.replyToCid }
    } as AppBskyFeedDefs.FeedViewPost : undefined;

    const quote = (params.quoteUri && params.quoteCid) ? {
        post: { uri: params.quoteUri, cid: params.quoteCid }
    } as AppBskyFeedDefs.FeedViewPost : undefined;

    // Use Screen with noPadding to allow Composer to handle its own full layout or modals
    // However, Composer is a Modal often, but here it's embedded or full screen.
    // The original code wraps it in a View with background color.
    return (
        <Screen noPadding style={{ backgroundColor: theme.colors.background }}>
            <Composer
                visible={visible}
                onClose={handleClose}
                onPost={handleClose}
                replyTo={replyTo}
                quote={quote}
            />
        </Screen>
    );
}
