import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSession } from "@/core/state/session";
import { useCallback } from "react";

/**
 * Hook to manage bookmarks (saved posts) for the current authenticated user.
 *
 * Bookmarks are stored locally per-user in `AsyncStorage` using the key pattern:
 *   `bookmarks_<did>`
 *
 * This is a temporary solution until ATproto exposes a public bookmarks record
 * collection. When it does, this hook should be migrated to use the remote API.
 */
export function useBookmarks() {
  const { session } = useSession();
  const did = session?.did;
  const queryClient = useQueryClient();

  /** Key used for react-query cache */
  const queryKey = ["bookmarks", did];

  /**
   * Loads bookmarks list (array of post URIs) from AsyncStorage.
   */
  const loadBookmarks = useCallback(async (): Promise<string[]> => {
    if (!did) return [];
    try {
      const raw = await AsyncStorage.getItem(`bookmarks_${did}`);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch (err) {
      console.error("Failed to load bookmarks", err);
      return [];
    }
  }, [did]);

  /**
   * Persists a new bookmarks list to AsyncStorage.
   */
  const persistBookmarks = useCallback(
    async (list: string[]) => {
      if (!did) return;
      try {
        await AsyncStorage.setItem(`bookmarks_${did}`, JSON.stringify(list));
      } catch (err) {
        console.error("Failed to persist bookmarks", err);
      }
    },
    [did]
  );

  /** Main query returning the bookmarks list */
  const { data: bookmarks = [], isLoading } = useQuery<string[]>({
    queryKey,
    queryFn: loadBookmarks,
    enabled: !!did,
  });

  /** Adds a URI to bookmarks list */
  const addMutation = useMutation({
    mutationFn: async (uri: string) => {
      const next = Array.from(new Set([uri, ...bookmarks]));
      await persistBookmarks(next);
      return next;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(queryKey, data);
    },
  });

  /** Removes a URI from bookmarks list */
  const removeMutation = useMutation({
    mutationFn: async (uri: string) => {
      const next = bookmarks.filter((u) => u !== uri);
      await persistBookmarks(next);
      return next;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(queryKey, data);
    },
  });

  const isBookmarked = useCallback(
    (uri: string) => bookmarks.includes(uri),
    [bookmarks]
  );

  return {
    bookmarks,
    isLoading,
    isBookmarked,
    addBookmark: addMutation.mutateAsync,
    removeBookmark: removeMutation.mutateAsync,
    toggleBookmark: async (uri: string) => {
      return isBookmarked(uri)
        ? await removeMutation.mutateAsync(uri)
        : await addMutation.mutateAsync(uri);
    },
  };
}