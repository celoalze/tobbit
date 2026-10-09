import type { BskyAgent } from "@atproto/api";
import { LoggerService } from "@/core/services/LoggerService";

// The shape of the read state object
export type ChannelState = {
  lastRead: string; // ISO string of the last read post's indexedAt
  lastReadUri: string; // URI of the last read post
};

export type ReadState = {
  globalLastRead?: string; // ISO string for "Mark All as Read" baseline
  channels: {
    [did: string]: ChannelState;
  };
};

import { APP_ID } from "@core/config";

const COLLECTION = `app.${APP_ID}.readstate`;
const LEGACY_RKEY = 'self';
const GLOBAL_RKEY = 'global';
const SHARD_COUNT = 4;
const MAX_CHANNELS = 1000;

const shardRkey = (i: number) => `shard-${i}`;

function hashDid(did: string): number {
  let h = 5381;
  for (let i = 0; i < did.length; i++) h = ((h << 5) + h + did.charCodeAt(i)) | 0;
  return Math.abs(h) % SHARD_COUNT;
}

function splitByShard(channels: Record<string, ChannelState>): Record<string, Record<string, ChannelState>> {
  const out: Record<string, Record<string, ChannelState>> = {};
  for (let i = 0; i < SHARD_COUNT; i++) out[shardRkey(i)] = {};
  for (const [did, st] of Object.entries(channels ?? {})) {
    out[shardRkey(hashDid(did))][did] = st;
  }
  return out;
}

async function getRecordSafe(agent: BskyAgent, rkey: string, signal?: AbortSignal): Promise<Record<string, unknown> | null> {
  try {
    const { data } = await agent.com.atproto.repo.getRecord({
      repo: agent.session?.did || '',
      collection: COLLECTION,
      rkey,
    }, { signal });
    const value = data.value;
    return value && typeof value === "object" ? value as Record<string, unknown> : null;
  } catch (e: unknown) {
    const status = e && typeof e === "object" && "status" in e ? e.status : undefined;
    if (signal && status !== 404) throw e;
    if (status !== 404) LoggerService.warn(`[ReadState] getRecord ${rkey} failed`, e);
    return null;
  }
}

function pruneChannels(channels: Record<string, ChannelState>): Record<string, ChannelState> {
  const entries = Object.entries(channels ?? {});
  if (entries.length <= MAX_CHANNELS) return channels ?? {};
  // Mantém os mais recentes por lastRead (LRU aproximado)
  entries.sort((a, b) => Date.parse(b[1]?.lastRead ?? '0') - Date.parse(a[1]?.lastRead ?? '0'));
  return Object.fromEntries(entries.slice(0, MAX_CHANNELS));
}

export const loadReadState = async (agent: BskyAgent): Promise<ReadState> => {
  const { state } = await loadReadStateRecord(agent);
  return state;
};

/**
 * Leitura leve: só o record global (1 req). Usado pelo poll periódico para
 * decidir SE vale buscar os 4 shards — antes eram 5 reqs a cada 20s
 * (~1300 req/5min só de readState). Agora ~1-5 req/min.
 */
export const loadReadStateGlobal = async (
  agent: BskyAgent,
  signal?: AbortSignal,
): Promise<{ globalLastRead?: string; updatedAt?: string }> => {
  try {
    const raw = await getRecordSafe(agent, GLOBAL_RKEY, signal);
    if (raw && typeof raw === 'object') {
      return {
        globalLastRead: (raw as any)?.globalLastRead as string | undefined,
        updatedAt: (raw as any)?.updatedAt as string | undefined,
      };
    }
    return {};
  } catch (error) {
    if (signal) throw error;
    LoggerService.error('Failed to load read state global:', error);
    return {};
  }
};

export const loadReadStateRecord = async (
  agent: BskyAgent,
  signal?: AbortSignal,
): Promise<{ state: ReadState; updatedAt?: string }> => {
  try {
    // Novo formato: global + shard-0..3 em paralelo. Fallback legado: self.
    const [globalRaw, ...shardsRaw] = await Promise.all([
      getRecordSafe(agent, GLOBAL_RKEY, signal),
      ...Array.from({ length: SHARD_COUNT }, (_, i) => getRecordSafe(agent, shardRkey(i), signal)),
    ]);

    const channels: Record<string, ChannelState> = {};
    let latestUpdatedAt: string | undefined;
    let foundSharded = false;

    const considerTs = (ts?: string) => {
      if (!ts) return;
      if (!latestUpdatedAt || Date.parse(ts) > Date.parse(latestUpdatedAt)) latestUpdatedAt = ts;
    };

    for (const raw of shardsRaw) {
      const st = (raw as any)?.channels;
      if (st && typeof st === 'object') {
        foundSharded = true;
        Object.assign(channels, st);
        considerTs((raw as any)?.updatedAt);
      }
    }
    const globalLastRead = (globalRaw as any)?.globalLastRead as string | undefined;
    if (globalRaw) {
      foundSharded = true;
      considerTs((globalRaw as any)?.updatedAt);
    }

    if (foundSharded) {
      return { state: { globalLastRead, channels: pruneChannels(channels) }, updatedAt: latestUpdatedAt };
    }

    // Fallback legado: self único
    const legacy = await getRecordSafe(agent, LEGACY_RKEY, signal);
    if (legacy && typeof legacy === 'object' && 'state' in (legacy as any)) {
      const st = (legacy as any).state as ReadState;
      // Migração preguiçosa: próxima save já escreve shardado
      return { state: { globalLastRead: st?.globalLastRead, channels: pruneChannels(st?.channels ?? {}) }, updatedAt: (legacy as any)?.updatedAt };
    }
    if (legacy && typeof legacy === 'object' && 'channels' in (legacy as any)) {
      return { state: { channels: pruneChannels((legacy as any).channels ?? {}) } };
    }
    return { state: { channels: {} } };
  } catch (error) {
    if (signal) throw error;
    LoggerService.error('Failed to load read state:', error);
    return { state: { channels: {} } };
  }
};

export const saveReadState = async (
  agent: BskyAgent,
  readState: ReadState
): Promise<void> => {
  const channels = pruneChannels(readState.channels ?? {});
  const now = new Date().toISOString();
  const byShard = splitByShard(channels);

  const puts: Promise<unknown>[] = [];
  // Global separado — markAllAsRead escreve 1 record minúsculo, não 4 shards
  puts.push(
    agent.com.atproto.repo.putRecord({
      repo: agent.session?.did || '',
      collection: COLLECTION,
      rkey: GLOBAL_RKEY,
      record: {
        $type: COLLECTION,
        globalLastRead: readState.globalLastRead,
        updatedAt: now,
      },
      validate: false,
    } as any),
  );
  for (let i = 0; i < SHARD_COUNT; i++) {
    const rkey = shardRkey(i);
    puts.push(
      agent.com.atproto.repo.putRecord({
        repo: agent.session?.did || '',
        collection: COLLECTION,
        rkey,
        record: {
          $type: COLLECTION,
          channels: byShard[rkey] ?? {},
          updatedAt: now,
        },
        validate: false,
      } as any),
    );
  }
  try {
    await Promise.all(puts);
  } catch (error) {
    LoggerService.error('Failed to save read state (sharded):', error);
    throw error;
  }
};
