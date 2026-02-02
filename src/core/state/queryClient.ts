import { QueryClient } from "@tanstack/react-query";
import { persistQueryClient } from '@tanstack/react-query-persist-client';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from "react-native";
import { StorageService } from '@/core/services/StorageService';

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

const PERSIST_VERSION = 1;
const APP_VERSION = (() => {
  try {
    const config = require('../../../app.json');
    return config?.expo?.version ?? config?.version ?? '0';
  } catch {
    return '0';
  }
})();
const CACHE_BUSTER = `app@${APP_VERSION}-persist-v${PERSIST_VERSION}`;

const asyncStoragePersister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: 'takaka_query_cache',
});

const shouldDehydrateWebQuery = (query: any) => {
  if (query?.state?.status !== 'success') return false;
  const rootKey = query?.queryKey?.[0];
  return rootKey === 'preferences' || rootKey === 'list-info';
};

// Only persist on native or if desired on web (web usually has limits so be careful)
if (Platform.OS !== 'web') {
    persistQueryClient({
        queryClient,
        persister: asyncStoragePersister,
        maxAge: 1000 * 60 * 60 * 24 * 7, // 7 days
        buster: CACHE_BUSTER,
    });
} else {
     const webPersister = createAsyncStoragePersister({
        storage: StorageService.general,
        key: 'takaka_query_cache',
     });
     persistQueryClient({
        queryClient,
        persister: webPersister,
        maxAge: 1000 * 60 * 60 * 24 * 7, // 7 days
        buster: CACHE_BUSTER,
        dehydrateOptions: {
          shouldDehydrateQuery: shouldDehydrateWebQuery,
        },
     });
}
