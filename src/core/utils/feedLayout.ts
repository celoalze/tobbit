import { AppBskyFeedDefs, AppBskyEmbedImages, AppBskyEmbedVideo, AppBskyEmbedRecordWithMedia, AppBskyEmbedGallery } from '@atproto/api';

// Extended type for feed items with pre-calculated layout info
export type FeedViewPostWithLayout = AppBskyFeedDefs.FeedViewPost & {
    _layout: {
        aspectRatio: number;
    };
};

// Helper to extract aspect ratio safely
function getAspectRatio(embed: any): number {
    let ratio = 1; // Default square

    if (!embed) return ratio;

    if (AppBskyEmbedImages.isView(embed)) {
        if (embed.images && embed.images.length > 0) {
            const dim = embed.images[0].aspectRatio;
            if (dim) {
                ratio = dim.width / dim.height;
            }
        }
    } else if (AppBskyEmbedGallery.isView(embed)) {
        const gallery = embed as any;
        if (gallery.items && gallery.items.length > 0) {
            const dim = gallery.items[0].aspectRatio;
            if (dim) {
                ratio = dim.width / dim.height;
            }
        }
    } else if (AppBskyEmbedVideo.isView(embed)) {
        // Videos are typically 16:9 unless metadata says otherwise
        const aspect = (embed as any).aspectRatio;
        if (aspect) {
            ratio = aspect.width / aspect.height;
        } else {
            ratio = 16 / 9;
        }
    } else if (AppBskyEmbedRecordWithMedia.isView(embed)) {
        return getAspectRatio((embed as any).media);
    }

    // Clamp ratio between 0.5 (tall vertical) and 2.0 (wide horizontal) to keep grid sane
    return Math.max(0.5, Math.min(2.0, ratio));
}

// Normalizer function
export function normalizeFeed(feed: AppBskyFeedDefs.FeedViewPost[]): FeedViewPostWithLayout[] {
    return feed.map(item => ({
        ...item,
        _layout: {
            aspectRatio: getAspectRatio(item.post.embed),
        },
    }));
}
