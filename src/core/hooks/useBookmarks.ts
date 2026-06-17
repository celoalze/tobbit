import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/core/state/session";
import { useCallback, useMemo } from "react";
import { AppBskyFeedDefs } from "@atproto/api";

/**
 * Hook to manage bookmarks (saved posts) for the current authenticated user.
 *
 * Uses Bluesky's native bookmark API (app.bsky.bookmark.createBookmark / deleteBookmark).
 */
export function useBookmarks() {
  const { agent, session } = useSession();
  const queryClient = useQueryClient();

  /**
   * Create bookmark mutation using Bluesky API
   */
  const createMutation = useMutation({
    mutationFn: async (post: { uri: string; cid: string }) => {
      if (!agent?.session) throw new Error("Not authenticated");
      // @ts-ignore - bookmark API may not be in older type definitions
      await agent.app.bsky.bookmark.createBookmark({
        uri: post.uri,
        cid: post.cid,
      });
    },
    onError: (error) => {
      console.error("Failed to create bookmark:", error);
    },
  });

  /**
   * Delete bookmark mutation using Bluesky API
   */
  const deleteMutation = useMutation({
    mutationFn: async (uri: string) => {
      if (!agent?.session) throw new Error("Not authenticated");
      // @ts-ignore - bookmark API may not be in older type definitions
      await agent.app.bsky.bookmark.deleteBookmark({
        uri,
      });
    },
    onError: (error) => {
      console.error("Failed to delete bookmark:", error);
    },
  });

  /**
   * Check if a post is bookmarked by looking at the post's viewer state
   * Note: This requires the post object with viewer state, not just the URI
   */
  const isBookmarked = useCallback(
    (post: AppBskyFeedDefs.PostView | undefined) => {
      return !!post?.viewer?.bookmarked;
    },
    []
  );

  /**
   * Toggle bookmark for a post
   */
  const toggleBookmark = useCallback(
    async (post: { uri: string; cid: string; viewer?: { bookmarked?: boolean } }) => {
      const currentlyBookmarked = !!post.viewer?.bookmarked;

      if (currentlyBookmarked) {
        await deleteMutation.mutateAsync(post.uri);
      } else {
        await createMutation.mutateAsync({ uri: post.uri, cid: post.cid });
      }
    },
    [createMutation, deleteMutation]
  );

  return {
    isBookmarked,
    addBookmark: createMutation.mutateAsync,
    removeBookmark: deleteMutation.mutateAsync,
    toggleBookmark,
    isLoading: createMutation.isPending || deleteMutation.isPending,
  };
}
