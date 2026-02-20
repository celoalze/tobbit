import React, { useMemo } from 'react';
import { AppBskyFeedDefs } from '@atproto/api';
import Composer from '@/features/composer/Composer';
import { useComposer } from '@/core/contexts/ComposerContext';

export const ComposerHost = () => {
  const { composerState, closeComposer } = useComposer();

  const replyTo = useMemo(() => {
    if (!composerState.replyTo) return undefined;
    return {
      post: {
        uri: composerState.replyTo.uri,
        cid: composerState.replyTo.cid,
        author: composerState.replyTo.author,
      },
    } as AppBskyFeedDefs.FeedViewPost;
  }, [composerState.replyTo]);

  const quote = useMemo(() => {
    if (!composerState.quotePost) return undefined;
    return {
      post: {
        uri: composerState.quotePost.uri,
        cid: composerState.quotePost.cid,
      },
    } as AppBskyFeedDefs.FeedViewPost;
  }, [composerState.quotePost]);

  return (
    <Composer
      visible={composerState.isOpen}
      onClose={closeComposer}
      onPost={closeComposer}
      replyTo={replyTo}
      quote={quote}
    />
  );
};

export default ComposerHost;
