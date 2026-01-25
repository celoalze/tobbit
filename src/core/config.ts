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
 * QUICK PDS SWITCH:
 * -----------------
 * 1. For Bluesky (default): No changes needed
 * 2. For custom PDS: Update the DEFAULT_* constants below or set env vars
 * 
 * Environment Variables (optional, override defaults):
 *   EXPO_PUBLIC_PDS           - Main PDS URL (authentication & data)
 *   EXPO_PUBLIC_PUBLIC_API    - Public API endpoint (unauthenticated reads)
 *   EXPO_PUBLIC_PLC_URL       - PLC Directory (DID resolution)
 *   EXPO_PUBLIC_RELAY_URL     - Relay/Firehose WebSocket
 *   EXPO_PUBLIC_WEB_BASE      - Web app base URL (for share links)
 *   EXPO_PUBLIC_VIDEO_URL     - Video service URL
 *   EXPO_PUBLIC_VIDEO_CDN     - Video CDN URL
 *   EXPO_PUBLIC_APP_URL       - This app's public URL (for OAuth)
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
// 🔧 PDS CONFIGURATION - EDIT HERE TO SWITCH NETWORKS
// =============================================================================

/**
 * Primary PDS (Personal Data Server)
 * This is where users authenticate and where their data is stored.
 * 
 * Examples:
 *   - Bluesky: "https://bsky.social"
 *   - Self-hosted: "https://pds.your-domain.com"
 */
export const DEFAULT_PDS: string =
    process.env.EXPO_PUBLIC_PDS ?? "https://bsky.social";

/**
 * Public API Endpoint
 * Used for unauthenticated reads (viewing public profiles, posts, etc.)
 * Falls back to DEFAULT_PDS if not specified.
 * 
 * Examples:
 *   - Bluesky: "https://public.api.bsky.app"
 *   - Self-hosted: Same as your PDS or a dedicated read-replica
 */
export const PUBLIC_PDS: string =
    process.env.EXPO_PUBLIC_PUBLIC_API ?? "https://public.api.bsky.app";

/**
 * PLC Directory
 * Decentralized identity registry for DID resolution.
 * 
 * Examples:
 *   - Bluesky/ATProto: "https://plc.directory"
 *   - Alternative: Your own PLC directory instance
 */
export const PLC_URL: string =
    process.env.EXPO_PUBLIC_PLC_URL ?? "https://plc.directory";

/**
 * Relay (Firehose) WebSocket
 * Real-time event stream from the network.
 * 
 * Examples:
 *   - Bluesky: "wss://bsky.network"
 *   - Alternative: Your relay instance
 */
export const RELAY_URL: string =
    process.env.EXPO_PUBLIC_RELAY_URL ?? "wss://bsky.network";

/**
 * Web App Base URL
 * Used for generating shareable links to profiles and posts.
 * Should point to a web interface for the network you're using.
 * 
 * Examples:
 *   - Bluesky: "https://bsky.app"
 *   - Self-hosted: "https://your-web-client.com"
 */
export const WEB_APP_BASE: string =
    process.env.EXPO_PUBLIC_WEB_BASE ?? "https://bsky.app";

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
    process.env.EXPO_PUBLIC_VIDEO_URL ?? "https://video.bsky.app";

/**
 * Video CDN URL
 * CDN endpoint for video playback.
 */
export const VIDEO_CDN_BASE: string =
    process.env.EXPO_PUBLIC_VIDEO_CDN ?? "https://video.cdn.bsky.app";

/**
 * Whitelisted Video Domains
 * Domains trusted for video content.
 * Add your self-hosted video domains here if using a custom PDS.
 */
export const WHITELISTED_VIDEO_DOMAINS: string[] = (() => {
    // Default Bluesky domains
    const defaults = ['bluesky.social', 'bsky.app', 'bsky.social'];

    // Extract domain from custom video URLs if configured
    const customDomains: string[] = [];
    try {
        if (process.env.EXPO_PUBLIC_VIDEO_URL) {
            customDomains.push(new URL(process.env.EXPO_PUBLIC_VIDEO_URL).hostname);
        }
        if (process.env.EXPO_PUBLIC_VIDEO_CDN) {
            customDomains.push(new URL(process.env.EXPO_PUBLIC_VIDEO_CDN).hostname);
        }
    } catch (e) {
        // Ignore URL parsing errors
    }

    return [...new Set([...defaults, ...customDomains])];
})();

// =============================================================================
// OAUTH CONFIGURATION
// =============================================================================

/**
 * OAuth Endpoints
 * Derived from DEFAULT_PDS for consistency.
 */
export const OAUTH_AUTHORIZATION_ENDPOINT = `${DEFAULT_PDS}/oauth/authorize`;
export const OAUTH_TOKEN_ENDPOINT = `${DEFAULT_PDS}/oauth/token`;
export const OAUTH_PAR_ENDPOINT = `${DEFAULT_PDS}/oauth/par`;

/**
 * App Base URL
 * Your app's public URL, required for OAuth redirect.
 * In development, set this to your local IP:port.
 */
const LOCAL_DEV_IP = "192.168.0.44"; // Update this if your IP changes
const PORT = "8081";
export const BASE_URL = (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin)
    ? window.location.origin
    : (process.env.EXPO_PUBLIC_APP_URL ?? `http://${LOCAL_DEV_IP}:${PORT}`);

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
    process.env.EXPO_PUBLIC_APPVIEW_DID ?? "did:web:api.bsky.app";
export const STAGING_APPVIEW_DID: string =
    process.env.EXPO_PUBLIC_STAGING_APPVIEW_DID ?? "did:web:api.staging.bsky.dev";

/**
 * Push App ID used in registerPush. Should match your app/bundle identifier.
 */
export const PUSH_APP_ID: string =
    process.env.EXPO_PUBLIC_PUSH_APP_ID ?? APP_ID;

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

/**
 * NetworkConfig Interface
 * For future support of switching between multiple networks at runtime.
 * Currently, the app uses environment variables at build time.
 */
export interface NetworkConfig {
    name: string;                // e.g. "Bluesky"
    pds: string;                 // e.g. "https://bsky.social"
    publicPds?: string;          // e.g. "https://public.api.bsky.app"
    plcDirectory: string;        // e.g. "https://plc.directory"
    relay: string;               // e.g. "wss://bsky.network"
    webApp: string;              // e.g. "https://bsky.app"
    videoService?: {
        web: string;             // e.g. "https://video.bsky.app"
        cdn: string;             // e.g. "https://video.cdn.bsky.app"
        whitelist: string[];     // e.g. ['bsky.app', 'bsky.social']
    };
}

/**
 * Predefined network configurations for quick switching.
 * To use a different network, update DEFAULT_NETWORK or set env vars.
 */
export const NETWORKS: Record<string, NetworkConfig> = {
    bluesky: {
        name: "Bluesky",
        pds: "https://bsky.social",
        publicPds: "https://public.api.bsky.app",
        plcDirectory: "https://plc.directory",
        relay: "wss://bsky.network",
        webApp: "https://bsky.app",
        videoService: {
            web: "https://video.bsky.app",
            cdn: "https://video.cdn.bsky.app",
            whitelist: ['bluesky.social', 'bsky.app', 'bsky.social'],
        },
    },
    // Add more networks here as needed:
    // myNetwork: {
    //     name: "My Custom Network",
    //     pds: "https://pds.mydomain.com",
    //     plcDirectory: "https://plc.mydomain.com",
    //     relay: "wss://relay.mydomain.com",
    //     webApp: "https://app.mydomain.com",
    // },
};

// Currently active network (for reference/logging)
export const CURRENT_NETWORK = "bluesky";
