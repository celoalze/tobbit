import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSession } from "@/core/state/session";
import { useCallback } from "react";
import { AppBskyFeedDefs } from "@atproto/api";

/**
 * Hook to manage reposts (re-shares) for the current authenticated user.
 *
 * Uses Bluesky's native repost API (agent.repost / agent.deleteRepost).
 */
export function useRepost() {
    const { agent } = useSession();
    const queryClient = useQueryClient();

    /**
     * Create repost mutation
     */
    const createMutation = useMutation({
        mutationFn: async (post: { uri: string; cid: string }) => {
            if (!agent?.session) throw new Error("Not authenticated");
            const res = await agent.repost(post.uri, post.cid);
            return res;
        },
        onError: (error) => {
            console.error("Failed to repost:", error);
        },
    });

    /**
     * Delete repost mutation
     */
    const deleteMutation = useMutation({
        mutationFn: async (uri: string) => {
            if (!agent?.session) throw new Error("Not authenticated");
            await agent.deleteRepost(uri);
        },
        onError: (error) => {
            console.error("Failed to delete repost:", error);
        },
    });

    /**
     * Toggle repost for a post
     * Returns the new repost URI if created, or undefined if deleted (or already existed and was deleted)
     */
    const toggleRepost = useCallback(
        async (post: { uri: string; cid: string; viewer?: { repost?: string } }) => {
            const currentRepostUri = post.viewer?.repost;

            if (currentRepostUri) {
                await deleteMutation.mutateAsync(currentRepostUri);
                return undefined; // Repost removed
            } else {
                const res = await createMutation.mutateAsync({ uri: post.uri, cid: post.cid });
                return res.uri; // Repost created
            }
        },
        [createMutation, deleteMutation]
    );

    return {
        repost: createMutation.mutateAsync,
        deleteRepost: deleteMutation.mutateAsync,
        toggleRepost,
        isLoading: createMutation.isPending || deleteMutation.isPending,
    };
}
