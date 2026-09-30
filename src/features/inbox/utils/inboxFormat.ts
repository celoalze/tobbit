import { AppBskyEmbedImages, AppBskyEmbedVideo, AppBskyEmbedExternal, AppBskyEmbedRecordWithMedia, AppBskyEmbedRecord } from '@atproto/api';

export const hasImageEmbed = (embed: any): boolean => {
    if (!embed) return false;
    if (AppBskyEmbedImages.isView(embed)) return true;
    if (AppBskyEmbedRecordWithMedia.isView(embed)) {
        return AppBskyEmbedImages.isView((embed as any).media);
    }
    return false;
};

export const hasExternalEmbed = (embed: any): boolean => {
    if (!embed) return false;
    if (AppBskyEmbedExternal.isView(embed)) return true;
    if (AppBskyEmbedRecordWithMedia.isView(embed)) {
        return AppBskyEmbedExternal.isView((embed as any).media);
    }
    return false;
};

export const hasVideoEmbed = (embed: any): boolean => {
    if (!embed) return false;
    if (AppBskyEmbedVideo.isView(embed)) return true;
    if (AppBskyEmbedRecordWithMedia.isView(embed)) {
        return AppBskyEmbedVideo.isView((embed as any).media);
    }
    return false;
};

export const hasQuoteEmbed = (embed: any): boolean => {
    if (!embed) return false;
    if (AppBskyEmbedRecord.isView(embed)) return true;
    if (AppBskyEmbedRecordWithMedia.isView(embed)) return true;
    return false;
};

export const formatShortTime = (indexedAtTs: number, indexedAt: string, nowTs: number): string => {
    if (!Number.isFinite(indexedAtTs)) return new Date(indexedAt).toLocaleDateString();
    const diff = (nowTs - indexedAtTs) / 1000;
    if (diff < 60) return 'Now';
    if (diff < 3600) return `${(diff / 60) | 0}m`;
    if (diff < 86400) return `${(diff / 3600) | 0}h`;
    if (diff < 604800) return `${(diff / 86400) | 0}d`;
    return new Date(indexedAtTs).toLocaleDateString();
};
