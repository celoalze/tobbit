import { AppBskyGraphStarterpack } from '@atproto/api';

export const getStarterPackRecord = (record: unknown): AppBskyGraphStarterpack.Record | null => {
    if (AppBskyGraphStarterpack.isRecord(record)) {
        return record;
    }
    return null;
};

export const getStarterPackName = (record: unknown, fallback: string) => {
    const parsed = getStarterPackRecord(record);
    return parsed?.name || fallback;
};

export const getStarterPackDescription = (record: unknown) => {
    const parsed = getStarterPackRecord(record);
    return parsed?.description || '';
};

export const parseStarterPackUri = (uri: string) => {
    if (!uri) return null;
    const match = uri.match(/^at:\/\/([^/]+)\/app\.bsky\.graph\.starterpack\/([^/]+)$/);
    if (!match) return null;
    return { did: match[1], rkey: match[2] };
};

export const parseFeedUris = (value: string) => {
    if (!value.trim()) return [] as string[];
    return value
        .split(/\n|,/)
        .map((item) => item.trim())
        .filter(Boolean);
};

export const serializeFeedUris = (feeds?: { uri: string }[] | null) => {
    if (!feeds || feeds.length === 0) return '';
    return feeds.map((item) => item.uri).join('\n');
};
