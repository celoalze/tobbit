import { Platform } from 'react-native';

/**
 * =============================================================================
 * NETWORK CONFIGURATION - CENTRAL PDS SETTINGS
 * =============================================================================
 * 
 * This file is the SINGLE SOURCE OF TRUTH for all network endpoints.
 *
 * To switch to a different PDS (Personal Data Server), modify the DEFAULTS
 * section below.
 *
 * =============================================================================
 */


// =============================================================================
// APP IDENTITY
// =============================================================================
export const APP_NAME = "Tobbit";
export const APP_ID = APP_NAME.toLowerCase(); // Lower-case identifier for storage keys, URL schemes, etc.
export const APP_SCHEME = "tobbit"; // Native deep-link scheme

// =============================================================================
// DEFAULT ENDPOINTS (EDIT THESE IF NOT USING ENV)
// =============================================================================

const DEFAULTS = {
    PDS_URL: "https://bsky.social",
    PUBLIC_API_URL: "https://public.api.bsky.app",
    PLC_URL: "https://plc.directory",
    RELAY_URL: "wss://bsky.network",
    WEB_BASE_URL: "https://bsky.app",
    VIDEO_URL: "https://video.bsky.app",
    VIDEO_CDN_URL: "https://video.cdn.bsky.app",
    APP_URL: "http://localhost:8081",
    APPVIEW_DID: "did:web:api.bsky.app",
    STAGING_APPVIEW_DID: "did:web:api.staging.bsky.dev",
    FRIENDS_FEED_URI: "",
    PDS_HOST_SUFFIXES: "bsky.social,bsky.network,host.bsky.network",
    INBOX_API_URL: "",
};

// =============================================================================
// 🔧 PDS CONFIGURATION - EDIT HERE TO SWITCH NETWORKS
// =============================================================================

export const DEFAULT_PDS: string =
    DEFAULTS.PDS_URL;

export const PUBLIC_PDS: string =
    DEFAULTS.PUBLIC_API_URL ?? DEFAULT_PDS;

export const PRIMARY_PDS: string = DEFAULT_PDS || PUBLIC_PDS;

export const PLC_URL: string =
    DEFAULTS.PLC_URL;

export const RELAY_URL: string =
    DEFAULTS.RELAY_URL;

export const WEB_APP_BASE: string =
    DEFAULTS.WEB_BASE_URL;

// Legacy alias for backwards compatibility
export const BSKY_APP_BASE = WEB_APP_BASE;

// =============================================================================
// VIDEO SERVICE CONFIGURATION
// =============================================================================

/**
 * Video Service URL
 * API endpoint for video uploads and processing.
 */
export const VIDEO_BASE_URL: string =
    DEFAULTS.VIDEO_URL;

/**
 * Video CDN URL
 * CDN endpoint for video playback.
 */
export const VIDEO_CDN_BASE: string =
    DEFAULTS.VIDEO_CDN_URL;

/**
 * Whitelisted Video Domains
 * Domains trusted for video content.
 * Add your self-hosted video domains here if using a custom PDS.
 */
export const WHITELISTED_VIDEO_DOMAINS: string[] = (() => {
    const configuredDomains: string[] = [];
    try {
        if (DEFAULT_PDS) {
            configuredDomains.push(new URL(DEFAULT_PDS).hostname);
        }
        if (PUBLIC_PDS) {
            configuredDomains.push(new URL(PUBLIC_PDS).hostname);
        }
        if (WEB_APP_BASE) {
            configuredDomains.push(new URL(WEB_APP_BASE).hostname);
        }
        if (VIDEO_BASE_URL) {
            configuredDomains.push(new URL(VIDEO_BASE_URL).hostname);
        }
        if (VIDEO_CDN_BASE) {
            configuredDomains.push(new URL(VIDEO_CDN_BASE).hostname);
        }
    } catch (e) {
        // Ignore URL parsing errors
    }

    return [...new Set(configuredDomains.filter(Boolean))];
})();

// =============================================================================
// OAUTH CONFIGURATION
// =============================================================================

/**
 * OAuth Endpoints
 * Derived from DEFAULT_PDS for consistency.
 */
export const OAUTH_AUTHORIZATION_ENDPOINT = `${PRIMARY_PDS}/oauth/authorize`;
export const OAUTH_TOKEN_ENDPOINT = `${PRIMARY_PDS}/oauth/token`;
export const OAUTH_PAR_ENDPOINT = `${PRIMARY_PDS}/oauth/par`;

export function getOAuthEndpoints(pdsUrl?: string) {
    const base = pdsUrl || PRIMARY_PDS;
    return {
        authorizationEndpoint: `${base}/oauth/authorize`,
        tokenEndpoint: `${base}/oauth/token`,
        parEndpoint: `${base}/oauth/par`,
    };
}

/**
 * App Base URL
 * Your app's public URL, required for OAuth redirect.
 * In development, set this to your local IP:port.
 */
export const BASE_URL = (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin)
    ? window.location.origin
    : DEFAULTS.APP_URL;

export const OAUTH_CLIENT_ID = `${BASE_URL}/client-metadata${Platform.OS === 'web' ? '' : '-native'}.json`;
// Keep simple for now unless native split is required, sibling had a split but I'll stick to this for now unless errors arise, effectively matching sibling's robustness on BASE_URL

// Inbox aggregation API (web-only by default). Override with EXPO_PUBLIC_INBOX_API_URL.
export const INBOX_API_URL: string = (typeof process !== 'undefined' && (process as any)?.env?.EXPO_PUBLIC_INBOX_API_URL)
    ? (process as any).env.EXPO_PUBLIC_INBOX_API_URL
    : (Platform.OS === 'web' ? `${BASE_URL}/api/inbox` : DEFAULTS.INBOX_API_URL);

// =============================================================================
// PUSH NOTIFICATIONS
// =============================================================================

/**
 * AppView DIDs used by the push registration endpoint.
 * Override with env vars if you run a custom AppView.
 */
export const APPVIEW_DID: string =
    DEFAULTS.APPVIEW_DID;
export const STAGING_APPVIEW_DID: string =
    DEFAULTS.STAGING_APPVIEW_DID;

// AT Protocol chat / private messaging settings
export const CHAT_PROXY_DID = 'did:web:api.bsky.chat';
export const DM_SERVICE_HEADERS = {
    'atproto-proxy': `${CHAT_PROXY_DID}#bsky_chat`,
};

/**
 * Push App ID used in registerPush. Should match your app/bundle identifier.
 */
export const PUSH_APP_ID: string =
    APP_ID;

// =============================================================================
// FEED DEFAULTS
// =============================================================================

export const DEFAULT_FRIENDS_FEED_URI: string =
    DEFAULTS.FRIENDS_FEED_URI;

export function getAppViewDid(serviceUrl?: string): string {
    if (!serviceUrl) return APPVIEW_DID;
    if (serviceUrl.includes('staging')) {
        return STAGING_APPVIEW_DID;
    }
    return APPVIEW_DID;
}

// =============================================================================
// LIMITS & CONSTANTS
// =============================================================================

export const MAX_IMAGE_SIZE_BYTES = 25_000_000; // 25MB image size limit
export const MAX_VIDEO_SIZE_BYTES = 300_000_000; // 300MB video size limit
export const MAX_VIDEO_DURATION_MS = 3 * 60 * 1000; // 3 minutes
export const MAX_POST_IMAGES = 10;
export const MAX_POST_VIDEOS = 1;

export const SUPPORTED_IMAGE_MIME_TYPES = [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
] as const;

export const SUPPORTED_VIDEO_MIME_TYPES = [
    'video/mp4',
    'video/mpeg',
    'video/webm',
    'video/quicktime',
] as const;

// Routes accessible to unauthenticated users
export const PUBLIC_ROUTES = [
    'profile',
    'post',
    'oauth',
    '@',
];

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Generate a shareable profile URL (links to YOUR app, not Bluesky)
 * Uses BASE_URL so shared links open in this app.
 */
export function getProfilePath(actor: string): string {
    const safeActor = actor ?? '';
    const encoded = encodeURIComponent(safeActor);
    if (safeActor.startsWith('did:')) {
        return `/profile/${encoded}`;
    }
    return `/@${encoded}`;
}

export function getProfileUrl(actor: string): string {
    return `${BASE_URL}${getProfilePath(actor)}`;
}

/**
 * Generate a shareable post URL (links to YOUR app, not Bluesky)
 * Uses BASE_URL so shared links open in this app.
 */
export function getPostUrl(handle: string, postId: string): string {
    return `${BASE_URL}${getPostPath(handle, postId)}`;
}

/**
 * Generate an internal post path for routing (relative URL).
 */
export function getPostPath(handle: string, postId: string): string {
    const safeHandle = handle ?? '';
    const encodedHandle = encodeURIComponent(safeHandle);
    const encodedPostId = encodeURIComponent(postId ?? '');
    if (safeHandle.startsWith('did:')) {
        return `/profile/${encodedHandle}/post/${encodedPostId}`;
    }
    return `/@${encodedHandle}/post/${encodedPostId}`;
}

/**
 * Generate external network URL (links to Bluesky or other network web app)
 * Use this when you specifically want to link to the external network.
 */
export function getExternalProfileUrl(handle: string): string {
    return `${BASE_URL}/profile/${handle}`;
}

export function getExternalPostUrl(handle: string, postId: string): string {
    return `${BASE_URL}/profile/${handle}/post/${postId}`;
}

/**
 * Extract post ID from AT Protocol URI
 * e.g., "at://did:plc:xyz/app.bsky.feed.post/abc123" -> "abc123"
 */
export function extractPostId(uri: string): string {
    return uri.split('/').pop() || '';
}

// =============================================================================
// FUTURE: MULTI-NETWORK SUPPORT
// =============================================================================

export interface NetworkConfig {
    name: string;
    pds: string;
    publicPds?: string;
    plcDirectory: string;
    relay: string;
    webApp: string;
    videoService?: {
        web: string;
        cdn: string;
        whitelist: string[];
    };
}

export const PDS_HOST_SUFFIXES: string[] = DEFAULTS.PDS_HOST_SUFFIXES
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
