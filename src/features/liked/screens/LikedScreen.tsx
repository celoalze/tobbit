import React, { useCallback, useState } from "react";
import { Header } from "@/design/components/header";
import { useSession } from "@/core/state/session";
import { Spinner } from "@/design/components/progress";
import { ProfileFeed } from "@/features/profile/components/ProfileFeed";
import Composer from "@/features/composer";
import { AppBskyFeedDefs } from "@atproto/api";
import { Screen } from "@/design/components/navigation";

export const LikedScreen = () => {
  const { session } = useSession();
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
      <Screen style={{ justifyContent: "center", alignItems: "center" }}>
        <Spinner />
      </Screen>
    );
  }

  return (
    <Screen noPadding>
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
    </Screen>
  );
};

export default LikedScreen;
