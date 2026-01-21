import { useEffect, useRef } from "react";
import { ViewToken } from "react-native";
import { FlashList } from "@shopify/flash-list";
import { useSession } from '@/core/state/session';
import { useDebouncedCallback } from "use-debounce";
import { AppBskyFeedDefs } from "@atproto/api";

export const useReadTracking = (profileDid: string | null) => {
  const { setReadState } = useSession();
  const listRef = useRef<FlashList<AppBskyFeedDefs.FeedViewPost>>(null);

  // Keep latest DID in a ref so callbacks always see the current value
  const didRef = useRef<string | null>(profileDid);
  useEffect(() => {
    didRef.current = profileDid;
  }, [profileDid]);

  // Debounced saver
  const debouncedSave = useDebouncedCallback(
    (did: string, lastRead: string, lastReadUri: string) => {
      setReadState(did, lastRead, lastReadUri);
    },
    1000
  );

  // Flush pending save on unmount so we don't lose the last position
  useEffect(() => {
    return () => {
      debouncedSave.flush();
    };
  }, [debouncedSave]);

  // Stable callback instance for FlashList
  // Note: useDebouncedCallback hook returns a memoized function, so we don't need useMemo for it
  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: ViewToken[] }) => {
      const did = didRef.current;
      if (!did) return;

      // Choose the newest (max indexedAt) visible item to prevent moving backwards
      let newest: { indexedAt: string; uri: string } | null = null;
      for (const vt of viewableItems) {
        if (!vt.isViewable || !vt.item) continue;
        const rawItem: any = vt.item;
        const feedItem: AppBskyFeedDefs.FeedViewPost | null =
          rawItem?.post ? rawItem : rawItem?.item?.post ? rawItem.item : null;
        const post = feedItem?.post;
        if (post?.indexedAt && post?.uri) {
          if (!newest || post.indexedAt > newest.indexedAt) {
            newest = { indexedAt: post.indexedAt, uri: post.uri };
          }
        }
      }

      if (newest) {
        debouncedSave(did, newest.indexedAt, newest.uri);
      }
    }
  ).current;

  return { listRef, onViewableItemsChanged };
};
