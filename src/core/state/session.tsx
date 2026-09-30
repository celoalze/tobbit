import { BskyAgent } from "@atproto/api";
import { useRouter, useSegments } from "expo-router";
import React, { useState, useEffect, createContext, useContext, useCallback } from "react";
import { AppState, Platform } from "react-native";
import { StorageService } from "@/core/services/StorageService";
import { BlueskyAdapter } from "@/core/api/adapters/BlueskyAdapter";
// Defer loading SecureStore to avoid touching `window` on web/SSR
const SecureStore: any = Platform.OS !== "web" ? require("expo-secure-store") : null;

import { loadReadState, loadReadStateRecord, loadReadStateGlobal, ReadState, saveReadState } from "@core/sync/readState";
import { DEFAULT_PDS, PUBLIC_PDS, PLC_URL, getOAuthEndpoints } from "@core/config";
import { useDebouncedCallback } from "use-debounce";
import { queryClient } from "./queryClient";
import { upsertProfileCache } from "./profileCache";
import { authorizeWithPKCE, applyOAuthToAgent, TokenResponse, resolvePdsEndpointForDid } from '@core/api/oauth';

import { APP_ID } from "@core/config";

const SESSION_STORAGE_KEY = `${APP_ID}_session`;
const READ_STATE_STORAGE_KEY = `${APP_ID}_readState`;
const READ_STATE_PENDING_KEY = `${APP_ID}_readState_pending`;

// Define the shape of the session data
interface Session {
  did: string;
  handle: string;
  email?: string;
  accessJwt: string;
  refreshJwt: string;
  service?: string;
  oauth?: boolean;
  dpopJkt?: string;
}

type UnreadCounts = { [did: string]: number };

// Define the context shape
interface SessionContextType {
  agent: BskyAgent; // Authenticated agent
  publicAgent: BskyAgent; // Public agent for unauthenticated requests
  api: BskyAgent; // Unified client (auth ? agent : publicAgent)
  session: Session | null;
  readState: ReadState;
  readStateVersion: number;
  unreadCounts: UnreadCounts;
  loading: boolean;
  login: (handleOrEmail: string, appPasword: string, serviceUrl?: string) => Promise<void>;
  loginOAuth: (handle?: string, serviceUrlOverride?: string) => Promise<void>;
  completeOAuth: (token: TokenResponse) => Promise<void>;
  logout: () => Promise<void>;
  setReadState: (did: string, lastRead: string, lastReadUri: string) => void;
  setReadStateBatch: (items: { did: string; lastRead: string; lastReadUri: string }[]) => void;
  markAllAsRead: () => void;
  setUnreadCount: (did: string, count: number) => void;
  refreshReadStateNow: () => Promise<void>;
  markReadForAuthors: (items: { did: string; lastRead: string; lastReadUri: string }[]) => void;
}

// Create the context
const SessionContext = createContext<SessionContextType | undefined>(
  undefined
);

// Create the provider component
export function SessionProvider(props: React.PropsWithChildren<{}>) {
  const [session, setSession] = useState<Session | null>(null);
  const [readState, setReadStateInternal] = useState<ReadState>({ channels: {} });
  const [readStateVersion, setReadStateVersion] = useState(0);
  const [unreadCounts, setUnreadCounts] = useState<UnreadCounts>({});
  const [loading, setLoading] = useState(true);
  const lastLocalReadStateChangeRef = React.useRef(0);
  const lastRemoteReadStateAtRef = React.useRef(0);
  const syncInFlightRef = React.useRef(false);
  const refreshReadStateNowRef = React.useRef<() => Promise<void>>(async () => {});

  const persistSessionHandler = (evt: string, session?: any) => {
    // This handler is no longer directly used by SessionProvider for instantiation logic,
    // but kept if needed for backward compatibility or direct agent usage.
    // The actual persistence is now handled by BlueskyAdapter and StorageService.
    if (session) {
      StorageService.secure.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    } else {
      StorageService.secure.removeItem(SESSION_STORAGE_KEY);
    }
  };

  // Lazily instantiate agents to avoid side effects at import time
  const agentRef = React.useRef<BskyAgent | null>(null);
  const publicAgentRef = React.useRef<BskyAgent | null>(null);
  const adapterRef = React.useRef<BlueskyAdapter | null>(null);



  if (!adapterRef.current) {
    adapterRef.current = new BlueskyAdapter(DEFAULT_PDS || PUBLIC_PDS);
    agentRef.current = adapterRef.current.getRawAgent();
  }

  const agent = agentRef.current!;
  const adapter = adapterRef.current!;
  // publicAgent is now managed by adapter, but for backward compat we can alias it or use adapter.publicAgent
  const publicAgent = adapter.publicAgent;

  useEffect(() => {
    if (!session || agent.session) return;

    const rehydrate = async () => {
      if (session.oauth) {
        try {
          await applyOAuthToAgent(adapter.getRawAgent(), session.dpopJkt);
          adapter.hydrateOAuthSession({
            ...session,
            service: session.service ?? DEFAULT_PDS ?? PUBLIC_PDS,
          });
        } catch (e) {
          console.warn('[Session] Failed to rehydrate OAuth session', e);
        }
      } else {
        try {
          await adapter.resumeSession(session as any);
        } catch (e) {
          console.warn('[Session] Failed to rehydrate password session', e);
        }
      }
    };

    rehydrate();
  }, [session, agent, adapter]);

  const saveReadStateDebounced = useDebouncedCallback(
    async (newReadState: ReadState) => {
      // 1. Save to LocalStorage/AsyncStorage
      await StorageService.general.setItem(READ_STATE_STORAGE_KEY, JSON.stringify(newReadState));

      // 2. Save to User Repo (Scalable Sync)
      if (agent.session) {
        try {
          await saveReadState(agent, newReadState);
          await StorageService.general.removeItem(READ_STATE_PENDING_KEY);
        } catch {
          await StorageService.general.setItem(READ_STATE_PENDING_KEY, JSON.stringify(newReadState));
        }
      }
    },
    2000
  );

  const persistReadStateNow = useCallback(async (newReadState: ReadState) => {
    await StorageService.general.setItem(READ_STATE_STORAGE_KEY, JSON.stringify(newReadState));
    if (agent.session) {
      try {
        await saveReadState(agent, newReadState);
        await StorageService.general.removeItem(READ_STATE_PENDING_KEY);
      } catch {
        await StorageService.general.setItem(READ_STATE_PENDING_KEY, JSON.stringify(newReadState));
      }
    }
  }, [agent]);

  const markReadForAuthors = useCallback((items: { did: string; lastRead: string; lastReadUri: string }[]) => {
    if (!items.length) return;
    setReadStateInternal((prevState) => {
      const currentChannels = prevState.channels || {};
      const nextChannels = { ...currentChannels };
      let hasChanges = false;

      for (const { did, lastRead, lastReadUri } of items) {
        const prevDate = currentChannels[did]?.lastRead || prevState.globalLastRead || 0;
        if (new Date(lastRead) > new Date(prevDate)) {
          nextChannels[did] = { lastRead, lastReadUri };
          hasChanges = true;
        }
      }

      if (!hasChanges) return prevState;

      // Set unread counts to zero for the updated channels.
      setUnreadCounts((prev) => {
        const next = { ...prev };
        for (const { did } of items) {
          next[did] = 0;
        }
        return next;
      });

      const newState = { ...prevState, channels: nextChannels };
      lastLocalReadStateChangeRef.current = Date.now();
      persistReadStateNow(newState);
      setReadStateVersion((v) => v + 1);
      return newState;
    });
  }, [persistReadStateNow]);

  const flushPendingReadState = useCallback(async () => {
    if (!agent.session) return;
    const pendingRaw = await StorageService.general.getItem(READ_STATE_PENDING_KEY);
    if (!pendingRaw) return;
    let pending: ReadState | null = null;
    try {
      pending = JSON.parse(pendingRaw) as ReadState;
    } catch {
      await StorageService.general.removeItem(READ_STATE_PENDING_KEY);
      return;
    }
    try {
      await saveReadState(agent, pending);
      await StorageService.general.removeItem(READ_STATE_PENDING_KEY);
    } catch (e) {
      console.warn('Failed to flush pending read state', e);
    }
  }, [agent]);

  const setUnreadCount = useCallback((did: string, count: number) => {
    setUnreadCounts((prev) => {
      if (prev[did] === count) {
        return prev;
      }
      return { ...prev, [did]: count };
    });
  }, []);

  const setReadState = useCallback((did: string, lastRead: string, lastReadUri: string) => {
    setReadStateInternal((prevState) => {
      // Safety check for undefined channels (e.g. initial state or malformed load)
      const currentChannels = prevState.channels || {};
      const prevChannel = currentChannels[did];
      const prevDate = prevChannel?.lastRead || prevState.globalLastRead || 0;

      const isNewer = new Date(lastRead) > new Date(prevDate);
      if (isNewer) {
        // Decrement since we've read a new post
        setUnreadCounts((prev) => {
          const newCount = Math.max(0, (prev[did] || 1) - 1);
          if (prev[did] === newCount) return prev;
          return { ...prev, [did]: newCount };
        });

        const newState = {
          ...prevState,
          channels: {
            ...currentChannels,
            [did]: { lastRead, lastReadUri }
          }
        };
        lastLocalReadStateChangeRef.current = Date.now();
        saveReadStateDebounced(newState);
        setReadStateVersion((v) => v + 1);
        return newState;
      }
      return prevState;
    });
  }, [saveReadStateDebounced]);

  const markAllAsRead = useCallback(() => {
    setReadStateInternal((prevState) => {
      const now = new Date().toISOString();
      const newState = {
        ...prevState,
        globalLastRead: now,
        channels: {} // Prune all individual channels as they are now older than global
      };
      // Reset all unread counts
      setUnreadCounts({});

      lastLocalReadStateChangeRef.current = Date.now();
      persistReadStateNow(newState);
      setReadStateVersion((v) => v + 1);
      return newState;
    });
  }, [persistReadStateNow]);

  // Deprecated/kept for compatibility if needed, but mapped to individual updates
  const setReadStateBatch = useCallback((items: { did: string; lastRead: string; lastReadUri: string }[]) => {
    // In new schema, if we just want to mark specific items, we update channels.
    setReadStateInternal((prevState) => {
      const newState = { ...prevState, channels: { ...prevState.channels } };
      let hasChanges = false;

      items.forEach(({ did, lastRead, lastReadUri }) => {
        const prevDate = prevState.channels[did]?.lastRead || prevState.globalLastRead || 0;
        if (new Date(lastRead) > new Date(prevDate)) {
          newState.channels[did] = { lastRead, lastReadUri };
          hasChanges = true;
        }
      });

      if (hasChanges) {
        lastLocalReadStateChangeRef.current = Date.now();
        saveReadStateDebounced(newState);
        setReadStateVersion((v) => v + 1);
        return newState;
      }
      return prevState;
    });
  }, [saveReadStateDebounced]);

  // Function to load session from storage
  const loadSession = async () => {
    setLoading(true);
    try {
      let sessionJson: string | null = null;
      if (Platform.OS === "web") {
        try {
          // Use StorageService for consistency
          sessionJson = await StorageService.secure.getItem(SESSION_STORAGE_KEY);
          console.log("[Session] Loaded session from storage:", sessionJson ? "FOUND" : "NOT FOUND");
        } catch (e) {
          console.warn("[Session] Error accessing storage", e);
        }
      } else {
        if (SecureStore) {
          sessionJson = await SecureStore.getItemAsync(SESSION_STORAGE_KEY);
        }
      }

      if (sessionJson) {
        const savedSession = JSON.parse(sessionJson);
        if (savedSession.oauth) {
          // OAuth re-hydration
          await applyOAuthToAgent(adapter.getRawAgent(), savedSession.dpopJkt);
          if (!savedSession.service && savedSession.did) {
            const resolvedPds = await resolvePdsEndpointForDid(savedSession.did);
            if (resolvedPds) {
              savedSession.service = resolvedPds;
            }
          }
          adapter.hydrateOAuthSession({
            ...savedSession,
            service: savedSession.service
          });
          setSession(savedSession);
          agentRef.current = adapter.getRawAgent();
        } else {
          // Standard password resume
          await adapter.resumeSession(savedSession);
          agentRef.current = adapter.getRawAgent();
          setSession(agentRef.current.session as Session);
        }

        // Load Read State:
        // 1. Try Local Storage first (fastest) on all platforms
        try {
          const savedReadState = await StorageService.general.getItem(READ_STATE_STORAGE_KEY);
          if (savedReadState) {
            const parsed = JSON.parse(savedReadState);
            // V2 Migration Check: If no 'channels' or 'globalLastRead', assume it's V1 flat map
            if (!parsed.channels && !parsed.globalLastRead) {
              setReadStateInternal({ channels: parsed });
            } else {
              setReadStateInternal(parsed);
            }
            setReadStateVersion((v) => v + 1);
          }
        } catch (e) { /* ignore */ }

        // 2. Try Repo (Sync) in background to avoid blocking app startup
        if (agentRef.current) {
          void (async () => {
            try {
              const loadedReadState = await loadReadState(agentRef.current!);
              if (loadedReadState && Object.keys(loadedReadState).length > 0) {
                setReadStateInternal(prev => ({ ...prev, ...loadedReadState }));
                await StorageService.general.setItem(READ_STATE_STORAGE_KEY, JSON.stringify(loadedReadState));
                setReadStateVersion((v) => v + 1);
              }
            } catch (e) {
              console.warn('[Session] Failed to sync read state from repo in background', e);
            }
          })();

          void flushPendingReadState();
        }
      }
    } catch (e) {
      console.error("Failed to load session", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSession();
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener("change", async (nextAppState) => {
      if (nextAppState === "active" && agent.session) {
        if (Platform.OS !== "web") {
          const loadedReadState = await loadReadState(agent);
          setReadStateInternal(loadedReadState);
          setReadStateVersion((v) => v + 1);
        }
        await flushPendingReadState();
        queryClient.invalidateQueries({ queryKey: ['preferences'] });
      }
    });

    return () => {
      sub.remove();
    };
  }, [agent]);

  useEffect(() => {
    if (!agent.session) return;
    let intervalId: ReturnType<typeof setInterval> | null = null;

    const syncReadState = async () => {
      if (syncInFlightRef.current) return;
      syncInFlightRef.current = true;
      try {
        // Barato primeiro: 1 req no global. Shards (4 reqs) só se o remoto
        // for mais novo que o último visto E que a última mudança local.
        const global = await loadReadStateGlobal(agent);
        const remoteTs = global.updatedAt ? Date.parse(global.updatedAt) : 0;
        if (!remoteTs || Number.isNaN(remoteTs)) {
          syncInFlightRef.current = false;
          return;
        }
        if (remoteTs <= lastRemoteReadStateAtRef.current) {
          syncInFlightRef.current = false;
          return;
        }
        // Avoid overwriting recent local changes.
        if (remoteTs <= lastLocalReadStateChangeRef.current) {
          syncInFlightRef.current = false;
          return;
        }

        const { state } = await loadReadStateRecord(agent);
        lastRemoteReadStateAtRef.current = remoteTs;
        setReadStateInternal((prev) => ({ ...prev, ...state }));
        setReadStateVersion((v) => v + 1);
        // Sem invalidate(['feed']): dots de unread derivam do contexto (já
        // re-renderiza via version bump); invalidar tudo causava refetch storm
        // de timelines/author feeds a cada sync. Posts novos chegam via live poll.
      } catch (e) {
        console.warn('[ReadState] Periodic sync failed', e);
      } finally {
        syncInFlightRef.current = false;
      }
    };

    refreshReadStateNowRef.current = syncReadState;

    const start = () => {
      if (intervalId) return;
      // 60s (era 20s × 5 records = ~1300 req/5min só de readState).
      intervalId = setInterval(syncReadState, 60000);
      syncReadState();
    };

    const stop = () => {
      if (!intervalId) return;
      clearInterval(intervalId);
      intervalId = null;
    };

    if (Platform.OS === 'web') {
      const onVisibility = () => {
        if (document.visibilityState === 'visible') start();
        else stop();
      };
      document.addEventListener('visibilitychange', onVisibility);
      start();
      return () => {
        document.removeEventListener('visibilitychange', onVisibility);
        stop();
      };
    }

    start();
    return () => {
      stop();
    };
  }, [agent]);

  const login = async (handleOrEmail: string, appPasword: string, serviceUrl?: string) => {
    let finalServiceUrl = serviceUrl;
    if (!finalServiceUrl) {
      if (handleOrEmail.includes('@') && !handleOrEmail.startsWith('@')) {
         finalServiceUrl = DEFAULT_PDS;
      } else {
         try {
           const cleanHandle = handleOrEmail.replace(/^@/, '');
           const res = await adapter.publicAgent.resolveHandle({ handle: cleanHandle });
           if (res.data.did) {
             const pdsUrl = await resolvePdsEndpointForDid(res.data.did);
             finalServiceUrl = pdsUrl || DEFAULT_PDS;
           }
         } catch (e) {
           console.warn('[Session] Handle resolution failed, falling back to DEFAULT_PDS', e);
           finalServiceUrl = DEFAULT_PDS;
         }
      }
    }
    try {
      const sessionData = await adapter.login(handleOrEmail, appPasword, finalServiceUrl);

      // Update local state
      setSession(sessionData as Session);
      agentRef.current = adapter.getRawAgent();

      if (Platform.OS !== "web") {
        const loadedReadState = await loadReadState(agentRef.current!);
        setReadStateInternal(loadedReadState);
        setReadStateVersion((v) => v + 1);
      }
      queryClient.invalidateQueries({ queryKey: ['feed'] });
    } catch (e) {
      console.error('[Session] Login failed', e);
      throw e;
    }
  };

  const completeOAuth = async (token: TokenResponse) => {
    // 1. Apply DPoP Patch (Transparent Interceptor)
    await applyOAuthToAgent(adapter.getRawAgent(), token.dpop_jkt);

    const did = token.sub || '';
    let handle = '';
    const finalHandle = handle || did;
    const resolvedPds = did ? await resolvePdsEndpointForDid(did) : null;
    const service = resolvedPds ?? DEFAULT_PDS ?? PUBLIC_PDS;

    // 2. Fetch Profile using PUBLIC agent (No Auth required)
    try {
      const { data } = await adapter.publicAgent.getProfile({ actor: did });
      upsertProfileCache(data);
      handle = data.handle;
    } catch (e) {
      console.warn('Failed to fetch public profile for OAuth user', e);
    }

    // 3. Construct Session Data
    const sessionData: Session = {
      accessJwt: token.access_token,
      refreshJwt: token.refresh_token ?? '',
      did: did,
      handle: finalHandle,
      service: service,
      oauth: true,
      dpopJkt: token.dpop_jkt,
    };

    // 4. Hydrate session locally
    try {
      adapter.hydrateOAuthSession({
        ...sessionData,
        service: service
      });

      // Persist
      await StorageService.secure.setItem(SESSION_STORAGE_KEY, JSON.stringify(sessionData));
    } catch (e) {
      console.warn('Failed to resume/persist OAuth session', e);
      throw e;
    }

    setSession(sessionData);
    agentRef.current = adapter.getRawAgent();

    if (Platform.OS !== 'web') {
      const loadedReadState = await loadReadState(agentRef.current);
      setReadStateInternal(loadedReadState);
      setReadStateVersion((v) => v + 1);
    }
    queryClient.invalidateQueries({ queryKey: ['feed'] });
  };


  const loginOAuth = async (handle?: string, serviceUrlOverride?: string) => {
    let finalServiceUrl = serviceUrlOverride || DEFAULT_PDS || PUBLIC_PDS;
    
    if (handle && !serviceUrlOverride) {
      try {
        const cleanHandle = handle.replace(/^@/, '');
        const res = await adapter.publicAgent.resolveHandle({ handle: cleanHandle });
        if (res.data.did) {
          const pdsUrl = await resolvePdsEndpointForDid(res.data.did);
          if (pdsUrl) finalServiceUrl = pdsUrl;
        }
      } catch (e) {
        console.warn('[Session] OAuth Handle resolution failed', e);
      }
    }

    const endpoints = getOAuthEndpoints(finalServiceUrl);
    const token = await authorizeWithPKCE({
      authorizationEndpoint: endpoints.authorizationEndpoint,
      pushedAuthorizationRequestEndpoint: endpoints.parEndpoint,
      tokenEndpoint: endpoints.tokenEndpoint,
    });

    await completeOAuth(token);
  };

  const logout = async () => {
    await adapter.logout();
    setSession(null);
    setReadStateInternal({ channels: {} });
    setUnreadCounts({});
    await StorageService.general.removeItem(READ_STATE_PENDING_KEY);
    queryClient.clear();
  };

  const value = {
    agent,
    publicAgent,
    session,
    readState,
    readStateVersion,
    unreadCounts,
    loading,
    login,
    loginOAuth,
    completeOAuth,
    logout,
    setReadState,
    setReadStateBatch,
    markAllAsRead,
    setUnreadCount,
    refreshReadStateNow: async () => {
      await refreshReadStateNowRef.current();
    },
    markReadForAuthors,
    // Unified API client that falls back to publicAgent if session is null
    get api() {
      return agent.session ? agent : publicAgent;
    },
  };

  return (
    <SessionContext.Provider value={value}>
      {props.children}
    </SessionContext.Provider>
  );
}

// Create a hook to use the session context
export function useSession() {
  const context = useContext(SessionContext);
  if (context === undefined) {
    throw new Error("useSession must be used within a SessionProvider");
  }
  return context;
}

// This hook previously handled route protection, but redirection is now centralized in app/_layout.tsx to avoid duplicate redirects that can cause loops.
export function useProtectedRoute() {
  // no-op: kept for backward compatibility if imported elsewhere
}
