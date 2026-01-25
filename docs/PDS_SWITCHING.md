# PDS Switching Guide (Technical)

This app uses hardcoded defaults for network endpoints. The default network is
Bluesky. To switch to a new PDS, edit the DEFAULTS block in
`src/core/config.ts` and rebuild the app.

## Steps

1) Open `src/core/config.ts`
2) Update the `DEFAULTS` object
3) Rebuild/restart the app (native + web)

## Configuration Surface (DEFAULTS)

- `PDS_URL`
  - Primary PDS URL used for auth and most writes/reads.
  - Used by: `DEFAULT_PDS`, `PRIMARY_PDS`, OAuth endpoints.
- `PUBLIC_API_URL`
  - Public read endpoint (can be same as PDS).
  - Used by: `PUBLIC_PDS`, `PRIMARY_PDS` fallback.
- `PLC_URL`
  - PLC directory (DID resolution).
  - Used by: OAuth DID resolution, agent config.
- `RELAY_URL`
  - Firehose relay for streaming.
  - Used by: any real-time subscriptions (if enabled).
- `WEB_BASE_URL`
  - External web client base for share links.
  - Used by: `getExternalProfileUrl`, `getExternalPostUrl`.
- `VIDEO_URL`
  - Video service API endpoint.
  - Used by: video processing and validation.
- `VIDEO_CDN_URL`
  - Video CDN endpoint for playback.
  - Used by: video domain whitelist.
- `APP_URL`
  - Base URL of this app (OAuth redirect, share links).
  - Used by: `BASE_URL`, OAuth client id.
- `APPVIEW_DID` / `STAGING_APPVIEW_DID`
  - AppView DIDs for push registration.
- `FRIENDS_FEED_URI`
  - Optional feed generator URI for the "Friends" chip.
  - Empty value hides the chip.
- `PDS_HOST_SUFFIXES`
  - Comma-separated host suffixes treated as hosted PDS.
  - Used by theme preference storage selection.

## Derived Endpoints

These are computed from the DEFAULTS above:

- `PRIMARY_PDS = DEFAULT_PDS || PUBLIC_PDS`
- `OAUTH_AUTHORIZATION_ENDPOINT = PRIMARY_PDS + /oauth/authorize`
- `OAUTH_TOKEN_ENDPOINT = PRIMARY_PDS + /oauth/token`
- `OAUTH_PAR_ENDPOINT = PRIMARY_PDS + /oauth/par`
- `BASE_URL = window.location.origin (web) OR APP_URL (native)`

## Mapping to Runtime Usage

- `src/core/api/agent.ts`
  - Uses `DEFAULT_PDS` and `PLC_URL` to build the agent.
- `src/core/api/adapters/BlueskyAdapter.ts`
  - Uses `DEFAULT_PDS`, `PUBLIC_PDS`, `PLC_URL`.
- `src/core/api/oauth.ts`
  - Uses `PLC_URL` and OAuth endpoints derived from `PRIMARY_PDS`.
- `src/core/utils/VideoUtils.ts`
  - Builds trusted video domain list from PDS/web/video URLs.
- `src/features/feed/components/FeedFilterBar.tsx`
  - Uses `DEFAULT_FRIENDS_FEED_URI`.

## Example

Set your values like:

```
const DEFAULTS = {
  PDS_URL: "https://pds.my-domain.com",
  PUBLIC_API_URL: "https://api.my-domain.com",
  PLC_URL: "https://plc.my-domain.com",
  RELAY_URL: "wss://relay.my-domain.com",
  WEB_BASE_URL: "https://web.my-domain.com",
  VIDEO_URL: "https://video.my-domain.com",
  VIDEO_CDN_URL: "https://video-cdn.my-domain.com",
  APP_URL: "https://app.my-domain.com",
  APPVIEW_DID: "did:web:appview.my-domain.com",
  STAGING_APPVIEW_DID: "did:web:appview.staging.my-domain.com",
  FRIENDS_FEED_URI: "",
  PDS_HOST_SUFFIXES: "my-domain.com",
};
```

## Common Pitfalls

- OAuth fails: check `PRIMARY_PDS`, `APP_URL`, and `APP_SCHEME`.
- Profile links open wrong site: check `WEB_BASE_URL`.
- Video previews not loading: check `VIDEO_URL`, `VIDEO_CDN_URL`, and whitelist.
- Theme preference sync behavior differs: check `PDS_HOST_SUFFIXES`.

## Verification Checklist

- Login works (PDS + OAuth).
- Feed loads (PUBLIC_API_URL/PDS).
- Profile and post links are correct.
- Video thumbnails render on web and native.
