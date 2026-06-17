import React, { useCallback, useState } from "react";
import { View } from "react-native";
import { Header } from "@/design/components/header";
import { useSession } from "@/core/state/session";
import { Spinner } from "@/design/components/progress";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "@/core/hooks/useAppTheme";
import { ProfileFeed } from "@/features/profile/components/ProfileFeed";
import Composer from "@/features/composer";
import { AppBskyFeedDefs } from "@atproto/api";
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const LikedScreen = () => {
  const { session } = useSession();
  const { t } = useTranslation();
  const { theme } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [composerVisible, setComposerVisible] = useState(false);
  const [replyTo, setReplyTo] = useState<AppBskyFeedDefs.FeedViewPost | undefined>(undefined);
  const [quote, setQuote] = useState<AppBskyFeedDefs.FeedViewPost | undefined>(undefined);

  const handleReply = useCallback((item: AppBskyFeedDefs.FeedViewPost) => {
    setReplyTo(item);
    setQuote(undefined);
    setComposerVisible(true);
  }, []);

  const handleQuote = useCallback((item: AppBskyFeedDefs.FeedViewPost) => {
    setQuote(item);
    setReplyTo(undefined);
    setComposerVisible(true);
  }, []);

  if (!session) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <Spinner />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background, paddingTop: insets.top }}>
      <Composer
        visible={composerVisible}
        onClose={() => {
          setComposerVisible(false);
          setReplyTo(undefined);
          setQuote(undefined);
        }}
        replyTo={replyTo}
        quote={quote}
        onPost={() => {
          // Refresh feed after posting
        }}
      />

      <ProfileFeed
        type="liked"
        variant="row"
        ListHeaderComponent={
          <Header titleKey="liked.title" showBackButton />
        }
        onReply={handleReply}
        onQuote={handleQuote}
      />
    </View>
  );
};

export default LikedScreen;
