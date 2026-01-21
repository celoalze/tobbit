import { QueryClient } from "@tanstack/react-query";
import { persistQueryClient } from '@tanstack/react-query-persist-client';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from "react-native";

export const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: 1000 * 60 * 5, // 5 minutes - data considered fresh, won't refetch
            gcTime: 1000 * 60 * 30, // 30 minutes - cache kept in memory (formerly cacheTime)
            refetchOnWindowFocus: false, // Don't refetch on tab focus
            retry: 2, // Retry failed queries twice
        },
    },
});

const asyncStoragePersister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: 'takaka_query_cache',
});

// Only persist on native or if desired on web (web usually has limits so be careful)
if (Platform.OS !== 'web') {
    persistQueryClient({
        queryClient,
        persister: asyncStoragePersister,
        maxAge: 1000 * 60 * 60 * 24 * 7, // 7 days
    });
} else {
     // Optional: Persist to localStorage on web if needed, but be mindful of quota
     // For now, we skip web persistence to keep it simple or implement localStorage persister later
}
