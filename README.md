<p align="center">
  <img src="assets/images/icon.png" alt="Tobbit" width="120" />
</p>

<h1 align="center">Tobbit</h1>

<p align="center">
  Cross-platform Bluesky client for Web, iOS and Android, built with React Native + Expo over the AT Protocol.
</p>

<p align="center">
  <a href="https://github.com/celoalze/tobbit/actions/workflows/ci.yml"><img src="https://github.com/celoalze/tobbit/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License: MIT" /></a>
</p>

Tobbit is a PDS-agnostic AT Protocol client: all network endpoints live in a single
configuration module (`src/core/config.ts`), so the same app can talk to Bluesky today
and to a self-hosted PDS/AppView tomorrow without touching feature code.

## Features

- **Feed & posts** — timeline, threads, replies, likes, reposts, bookmarks and rich embeds (images/video)
- **Profiles & search** — profiles, followers/following, search with trending topics and suggestions
- **Notifications & lists** — activity feed, user lists (create, pin, browse members)
- **Messages & inbox** — direct-message conversations and an aggregated inbox of broadcast channels, served by a small serverless BFF (`api/inbox.ts`) with caching and rate-limit cooldowns
- **Composer** — posts with media uploads (images/video), drafts, and optimistic updates with rollback
- **Accounts** — OAuth (authorization code + PKCE, DPoP-bound tokens), biometric lock, session persistence
- **Design system** — centralized components and tokens (`src/design`), dark/light themes, 44px touch targets, safe-area aware layouts
- **Internationalization** — English, Spanish and Portuguese (`src/languages`)

## Tech stack

| Area | Technology |
| --- | --- |
| App | React Native 0.86 + Expo 57 (Expo Router, typed routes) |
| UI | React 19, React Native Web, `@shopify/flash-list`, Reanimated |
| State | TanStack Query (+ persisted async-storage client) |
| Protocol | `@atproto/api`, OAuth/DPoP, custom lexicons in `lexicon/` |
| Language | TypeScript (strict), Zod runtime validation |
| Tooling | Jest (`jest-expo`), Babel, patch-package |
| Web deploy | Vercel (`vercel.json` + `api/inbox.ts` serverless function) |
| Mobile builds | EAS Build (`eas.json`) |

## Prerequisites

- **Node.js 22** (matches CI) and npm
- Expo Go or an Android emulator/device for native runs (optional for web-only development)
- An EAS account only if you want to run cloud/native builds — link your own project with `eas init` (no project is linked in this repo)

> **Windows note:** `.npmrc` sets `legacy-peer-deps=true`. `i18next@25` declares a
> TypeScript `^5` peer, while this project uses TypeScript 6; the conflict is types-only.

## Quick start

```bash
git clone https://github.com/celoalze/tobbit.git
cd tobbit
npm install
cp .env.example .env   # optional — sensible defaults exist in src/core/config.ts
npm start              # Metro dev server; then press w / a / i, or use a browser/device
```

Shortcuts: `npm run web`, `npm run android`, `npm run ios`.

### Web + local inbox BFF (no Vercel login needed)

The inbox aggregation endpoint (`POST /api/inbox`) can run locally with the same
handler used on Vercel:

```bash
npm run dev:inbox-local   # serves http://localhost:3000/api/inbox
```

Then start Expo web with `EXPO_PUBLIC_INBOX_API_URL=http://localhost:3000/api/inbox`
set **before** Metro bundles (the value is inlined at build time). On Windows,
`npm run dev:web-inbox` (PowerShell) starts both processes for you.

## Scripts

| Script | Description |
| --- | --- |
| `npm start` | Expo dev server |
| `npm run web` / `android` / `ios` | Expo dev server targeting a platform |
| `npm run build:web` | Export the web build to `dist/` |
| `npm test` | Jest in watch mode |
| `npm run dev:inbox-local` | Local inbox BFF on port 3000 (`INBOX_PORT` to override) |
| `npm run dev:web-inbox` | Windows helper: inbox BFF + Expo web |

## Environment variables

See [`.env.example`](.env.example). Summary:

| Variable | Where | Purpose |
| --- | --- | --- |
| `EXPO_PUBLIC_INBOX_API_URL` | Client (web) | Optional override for the inbox endpoint; defaults to same-origin `/api/inbox` |
| `TOBBIT_CACHE_REST_URL` / `TOBBIT_CACHE_REST_TOKEN` | Server only (Vercel function) | Optional Redis REST cache. **Never** use an `EXPO_PUBLIC_` prefix — that ships credentials to the browser |
| `INBOX_PORT` | Local dev server | Port for `scripts/inbox-server.mjs` (default 3000) |

If the Redis variables are unset, the inbox handler falls back to a bounded in-memory cache.

## Project structure

```
app/                 Expo Router routes (auth, tabs, profile, messages, settings…)
api/inbox.ts         Vercel serverless handler for the inbox BFF
lexicon/             Custom AT Protocol lexicon definitions
public/              OAuth client-metadata documents (web + native)
scripts/             Local inbox server, load regression, dev helpers
src/
  core/              App-wide infrastructure: config.ts, api adapters, services, state, hooks
  design/            Design system: components, tokens, theme
  features/          Feature-first modules (feed, post, profile, inbox, messages…)
  languages/         i18n resources (en / es / pt)
  layout/            Responsive layout panes and navigation
docs/                Architecture, design-system, testing and infrastructure notes
```

Key patterns: **service–adapter** (features depend on `ISocialAgent`, not on a specific
PDS), **feature-first organization**, **centralized design tokens/components**, and
**optimistic UI** for social actions. See [`docs/`](docs/README.md) and [`AGENTS.md`](AGENTS.md).

## Testing & CI

GitHub Actions (`.github/workflows/ci.yml`) runs on push/PR to `main`:

```bash
npm test -- --watchAll=false --runInBand   # unit tests
npx tsc --noEmit                            # typecheck (app)
npx tsc --project tsconfig.tests.json --noEmit  # typecheck (tests)
node scripts/load-inbox.mjs                 # local inbox load regression (mocked upstream)
npm run build:web                           # web build
npx expo export --platform android --output-dir .expo/validation/android
npx expo export --platform ios --output-dir .expo/validation/ios
```

## Deployment notes

- **Web (Vercel):** `vercel.json` builds with `npm run build:web` into `dist/` and rewrites
  non-API routes to the SPA entry. Set the server-only `TOBBIT_CACHE_*` variables in the
  Vercel project if you want the shared inbox cache.
- **OAuth client:** `public/client-metadata.json` (and `-native.json`) must match your
  deployment origin — update `client_id`, `client_uri` and `redirect_uris` when self-hosting,
  and keep the files served from your domain root.
- **Mobile (EAS):** run `eas init` to link your own EAS project, then `eas build`.
  Change the Android `package` / URL `scheme` in `app.json` if you ship under a different identity.

## Security

- Never commit `.env`, tokens, keystores or network captures (HAR files) — all are git-ignored.
- Server credentials (`TOBBIT_CACHE_REST_TOKEN`) belong only in server-side env (e.g. Vercel), never in `EXPO_PUBLIC_*` variables.
- Report vulnerabilities privately to the maintainer instead of opening a public issue.

## Contributing

Contributions are welcome. Please follow the rules in [`AGENTS.md`](AGENTS.md): reuse centralized
components from `src/design/components`, use only design tokens (no hardcoded colors/spacing),
route all user-facing text through `src/languages`, and make interactive elements accessible
(label + role, ≥44px targets). Run the test/typecheck commands above before opening a PR.

## License

[MIT](LICENSE) © 2026 Celo Zaga
