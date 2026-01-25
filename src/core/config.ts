import { Platform } from 'react-native';

/**
 * =============================================================================
 * NETWORK CONFIGURATION - CENTRAL PDS SETTINGS
 * =============================================================================
 * 
 * This file is the SINGLE SOURCE OF TRUTH for all network endpoints.

 * To switch to a different PDS (Personal Data Server), modify the values below
 * or set the corresponding environment variables.
 * 
 * Environment Variables:
 *   EXPO_PUBLIC_PDS           - Main PDS URL (authentication & data)
 *   EXPO_PUBLIC_PUBLIC_API    - Public API endpoint (unauthenticated reads)
 *   EXPO_PUBLIC_PLC_URL       - PLC Directory (DID resolution)
 *   EXPO_PUBLIC_RELAY_URL     - Relay/Firehose WebSocket
 *   EXPO_PUBLIC_WEB_BASE      - Web app base URL (for share links)
 *   EXPO_PUBLIC_VIDEO_URL     - Video service URL
 *   EXPO_PUBLIC_VIDEO_CDN     - Video CDN URL
 *   EXPO_PUBLIC_APP_URL       - This app's public URL (for OAuth)
 *   EXPO_PUBLIC_PDS_HOST_SUFFIXES - Comma-separated host suffixes treated as hosted PDS (e.g. "example.com,example.net")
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
// ENV VALIDATION
// =============================================================================

const REQUIRED_ENV_VARS = [
    'EXPO_PUBLIC_PDS',
    'EXPO_PUBLIC_PLC_URL',
    'EXPO_PUBLIC_WEB_BASE',
    'EXPO_PUBLIC_APP_URL',
];

const warnMissingEnv = () => {
    const env = (typeof process !== 'undefined' ? process.env : undefined) as
        | Record<string, string | undefined>
        | undefined;
    if (!env) return;

    const missing = REQUIRED_ENV_VARS.filter((key) => !env[key]);
    if (missing.length === 0) return;

    console.warn(
        `[config] Missing required env vars: ${missing.join(', ')}. ` +
        'Set them to avoid runtime issues when switching PDS.',
    );
};

warnMissingEnv();

// =============================================================================
// 🔧 PDS CONFIGURATION - EDIT HERE TO SWITCH NETWORKS
// =============================================================================

export const DEFAULT_PDS: string =
    process.env.EXPO_PUBLIC_PDS ?? "";

export const PUBLIC_PDS: string =
    process.env.EXPO_PUBLIC_PUBLIC_API ?? DEFAULT_PDS;

export const PRIMARY_PDS: string = DEFAULT_PDS || PUBLIC_PDS;

export const PLC_URL: string =
    process.env.EXPO_PUBLIC_PLC_URL ?? "";

export const RELAY_URL: string =
    process.env.EXPO_PUBLIC_RELAY_URL ?? "";

export const WEB_APP_BASE: string =
    process.env.EXPO_PUBLIC_WEB_BASE ?? "";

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
    process.env.EXPO_PUBLIC_VIDEO_URL ?? "";

/**
 * Video CDN URL
 * CDN endpoint for video playback.
 */
export const VIDEO_CDN_BASE: string =
    process.env.EXPO_PUBLIC_VIDEO_CDN ?? "";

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
        if (process.env.EXPO_PUBLIC_VIDEO_URL) {
            configuredDomains.push(new URL(process.env.EXPO_PUBLIC_VIDEO_URL).hostname);
        }
        if (process.env.EXPO_PUBLIC_VIDEO_CDN) {
            configuredDomains.push(new URL(process.env.EXPO_PUBLIC_VIDEO_CDN).hostname);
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

/**
 * App Base URL
 * Your app's public URL, required for OAuth redirect.
 * In development, set this to your local IP:port.
 */
export const BASE_URL = (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin)
    ? window.location.origin
    : (process.env.EXPO_PUBLIC_APP_URL ?? "");

export const OAUTH_CLIENT_ID = `${BASE_URL}/client-metadata${Platform.OS === 'web' ? '' : '-native'}.json`;
// Keep simple for now unless native split is required, sibling had a split but I'll stick to this for now unless errors arise, effectively matching sibling's robustness on BASE_URL

// =============================================================================
// PUSH NOTIFICATIONS
// =============================================================================

/**
 * AppView DIDs used by the push registration endpoint.
 * Override with env vars if you run a custom AppView.
 */
export const APPVIEW_DID: string =
    process.env.EXPO_PUBLIC_APPVIEW_DID ?? "";
export const STAGING_APPVIEW_DID: string =
    process.env.EXPO_PUBLIC_STAGING_APPVIEW_DID ?? "";

/**
 * Push App ID used in registerPush. Should match your app/bundle identifier.
 */
export const PUSH_APP_ID: string =
    process.env.EXPO_PUBLIC_PUSH_APP_ID ?? APP_ID;

// =============================================================================
// FEED DEFAULTS
// =============================================================================

export const DEFAULT_FRIENDS_FEED_URI: string =
    process.env.EXPO_PUBLIC_FRIENDS_FEED_URI ?? "";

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
export const MAX_VIDEO_SIZE_BYTES = 100_000_000; // 100MB video size limit

// Routes accessible to unauthenticated users
export const PUBLIC_ROUTES = [
    'profile',
    'post',
    'oauth',
];

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Generate a shareable profile URL (links to YOUR app, not Bluesky)
 * Uses BASE_URL so shared links open in this app.
 */
export function getProfileUrl(handle: string): string {
    return `${BASE_URL}/profile/${handle}`;
}

/**
 * Generate a shareable post URL (links to YOUR app, not Bluesky)
 * Uses BASE_URL so shared links open in this app.
 */
export function getPostUrl(handle: string, postId: string): string {
    return `${BASE_URL}/profile/${handle}/post/${postId}`;
}

/**
 * Generate external network URL (links to Bluesky or other network web app)
 * Use this when you specifically want to link to the external network.
 */
export function getExternalProfileUrl(handle: string): string {
    return `${WEB_APP_BASE}/profile/${handle}`;
}

export function getExternalPostUrl(handle: string, postId: string): string {
    return `${WEB_APP_BASE}/profile/${handle}/post/${postId}`;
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

export const PDS_HOST_SUFFIXES: string[] = (process.env.EXPO_PUBLIC_PDS_HOST_SUFFIXES ?? "")
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
