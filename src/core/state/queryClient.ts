import { QueryClient } from "@tanstack/react-query";
import { persistQueryClient } from '@tanstack/react-query-persist-client';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from "react-native";
import { shouldPersistQuery } from '@/core/utils/cachePolicy';
import { StorageService } from '@/core/services/StorageService';

export const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: 1000 * 60 * 2, // 2min — RSS inbox é fresco, perfil é estável
            gcTime: 1000 * 60 * 15, // 15min — feed é descartável, não persiste
            refetchOnWindowFocus: false,
            refetchOnReconnect: false,
            retry: 1, // 1 retry — AppView rate-limita, 2 retries causa storm
        },
    },
});

const PERSIST_VERSION = 2;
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
  key: 'tobbit_query_cache',
});

// Only persist on native or if desired on web (web usually has limits so be careful)
if (Platform.OS !== 'web') {
    persistQueryClient({
        queryClient,
        persister: asyncStoragePersister,
        maxAge: 1000 * 60 * 60 * 24 * 7, // 7 days
        buster: CACHE_BUSTER,
        dehydrateOptions: { shouldDehydrateQuery: shouldPersistQuery },
    });
} else {
     const webPersister = createAsyncStoragePersister({
        storage: StorageService.general,
        key: 'tobbit_query_cache',
     });
     persistQueryClient({
        queryClient,
        persister: webPersister,
        maxAge: 1000 * 60 * 60 * 24 * 7, // 7 days
        buster: CACHE_BUSTER,
        dehydrateOptions: {
          shouldDehydrateQuery: shouldPersistQuery,
        },
     });
}
