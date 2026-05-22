import * as Crypto from 'expo-crypto';
import * as AuthSession from 'expo-auth-session';
import { BskyAgent } from '@atproto/api';
import { GenerateKeyPairResult, exportJWK, generateKeyPair, importJWK, SignJWT, jwtVerify, calculateJwkThumbprint, decodeJwt } from 'jose';
import { getPdsEndpoint, isValidDidDoc } from '@atproto/common-web';
import { OAUTH_CLIENT_ID, APP_SCHEME, PLC_URL, getOAuthEndpoints } from "@core/config";
import * as WebBrowser from 'expo-web-browser';
import { StorageService } from "@core/services/StorageService";
import { Platform } from 'react-native';

// ----------------------------------------------------------------------------
// oauth.ts - Handles atproto OAuth 2.1 PKCE flow + DPoP
// ----------------------------------------------------------------------------

export interface TokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in?: number; // seconds
  scope?: string;
  token_type: 'DPoP' | 'Bearer';
  sub?: string; // DID
  dpop_jkt?: string;
}

const DPOP_KEY_TAG = 'dpop_key_v1';
const DPOP_KEY_PREFIX = 'dpop_key_';
const PKCE_VERIFIER_TAG = 'pkce_verifier';

export const REDIRECT_URI = AuthSession.makeRedirectUri({
  native: `${APP_SCHEME}://oauth`,
  path: 'oauth'
});

// Helper: Get or create DPoP Key Pair
async function getDPoPKeyPair(options?: { jkt?: string; forceNew?: boolean }): Promise<{ privateKey: CryptoKey, publicJwk: any, jkt: string }> {
  const keyTag = options?.jkt ? `${DPOP_KEY_PREFIX}${options.jkt}` : DPOP_KEY_TAG;
  // Try to load existing key from SecureStorage
  const privateJwkString = options?.forceNew ? null : await StorageService.secure.getItem(keyTag);

  if (privateJwkString) {
    try {
      const jwk = JSON.parse(privateJwkString);
      const privateKey = (await importJWK(jwk, 'ES256')) as CryptoKey;
      const { d, ...publicJwk } = jwk; // Derive public JWK by removing private 'd' param
      const jkt = options?.jkt ?? await calculateJwkThumbprint(publicJwk, 'sha256');
      return { privateKey, publicJwk, jkt };
    } catch (e) {
      console.warn('Failed to import DPoP key', e);
    }
  }

  // Strict mode: if JKT was requested but key not found/valid, DO NOT generate a new one.
  if (options?.jkt) {
    throw new Error(`DPoP key not found for JKT: ${options.jkt}`);
  }

  // Generate new key
  // Fix: Must be extractable for DPoP usage (exportJWK)
  const { privateKey } = (await generateKeyPair('ES256', { extractable: true })) as { privateKey: CryptoKey };
  const jwk = await exportJWK(privateKey);
  // Explicitly destructure to ensure we don't leak private key if the spread behaves unexpectedly
  const publicJwk = {
    kty: jwk.kty,
    crv: jwk.crv,
    x: jwk.x,
    y: jwk.y
  };

  const serialized = JSON.stringify(jwk);
  await StorageService.secure.setItem(DPOP_KEY_TAG, serialized);
  const jkt = await calculateJwkThumbprint(publicJwk, 'sha256');
  await StorageService.secure.setItem(`${DPOP_KEY_PREFIX}${jkt}`, serialized);

  return { privateKey, publicJwk, jkt };
}


// Helper: Create DPoP Proof JWT
async function createDPoPProof(
  url: string,
  method: string,
  privateKey: CryptoKey,
  publicJwk: any,
  nonce?: string,
  accessToken?: string
): Promise<string> {
  let htu = url;
  try {
    const parsed = new URL(url);
    htu = `${parsed.origin}${parsed.pathname}`;
  } catch {
    htu = url.split('?')[0].split('#')[0];
  }

  const payload: any = {
    htm: method.toUpperCase(),
    htu,
  };
  if (nonce) {
    payload.nonce = nonce;
  }

  if (accessToken) {
    // Calculate 'ath' (Access Token Hash)
    const hash = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      accessToken,
      { encoding: Crypto.CryptoEncoding.BASE64 }
    );
    // Correct base64url encoding
    payload.ath = hash.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  const jwt = new SignJWT(payload)
    .setProtectedHeader({ alg: 'ES256', typ: 'dpop+jwt', jwk: publicJwk })
    .setIssuedAt()
    .setJti(Crypto.randomUUID());

  return await jwt.sign(privateKey);
}

/**
 * Performs PKCE-secured authorization code flow with DPoP.
 */
export async function authorizeWithPKCE({
  authorizationEndpoint,
  tokenEndpoint,
  pushedAuthorizationRequestEndpoint,
  scope = 'atproto transition:generic',
}: {
  authorizationEndpoint: string;
  tokenEndpoint: string;
  pushedAuthorizationRequestEndpoint: string;
  scope?: string;
}): Promise<TokenResponse> {

  // 1. Prepare PKCE
  const verifier = await getRandomString(96);
  const codeChallenge = await sha256Base64Url(verifier);

  let redirectUri = REDIRECT_URI;
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    // Force strict redirect URI on web to avoid AuthSession inconsistencies
    redirectUri = `${window.location.origin}/oauth`;
  }
  console.log('[OAuth] Using Redirect URI:', redirectUri);
  console.log('[OAuth] client_id:', OAUTH_CLIENT_ID);

  // Persist verifier for resume flow (Redirect Flow on Web)
  if (Platform.OS === 'web') {
    await StorageService.secure.setItem(PKCE_VERIFIER_TAG, verifier);
  }

  // 2. Prepare DPoP Key
  let { privateKey: dpopKey, publicJwk, jkt: dpopJkt } = await getDPoPKeyPair();

  // 3. Compose Authorization URL
  const state = Crypto.randomUUID();
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: OAUTH_CLIENT_ID, // URL to client-metadata.json
    redirect_uri: redirectUri,
    state,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    scope,
    dpop_jkt: dpopJkt,
  });

  console.log('[OAuth] PAR params:', params.toString());

  let requestUri: string;
  try {
    requestUri = await createPushedAuthorizationRequest(
      pushedAuthorizationRequestEndpoint,
      params,
      dpopKey,
      publicJwk,
    );
  } catch (e: any) {
    const code = e?.code ? String(e.code) : '';
    if (code === 'invalid_dpop_proof' || code === 'invalid_dpop_jkt') {
      const refreshed = await getDPoPKeyPair({ forceNew: true });
      dpopKey = refreshed.privateKey;
      publicJwk = refreshed.publicJwk;
      dpopJkt = refreshed.jkt;
      params.set('dpop_jkt', dpopJkt);
      requestUri = await createPushedAuthorizationRequest(
        pushedAuthorizationRequestEndpoint,
        params,
        dpopKey,
        publicJwk,
      );
    } else {
      throw e;
    }
  }

  const authUrl = `${authorizationEndpoint}?${new URLSearchParams({
    client_id: OAUTH_CLIENT_ID,
    request_uri: requestUri,
  }).toString()}`;
  console.log('Starting OAuth flow:', authUrl);

  // 4. Launch Browser
  // AuthSession.startAsync is deprecated/removed in favor of WebBrowser.openAuthSessionAsync for imperative calls
  const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUri);

  if (result.type !== 'success') {
    // User cancelled or error
    // If it was a redirect (on web), the promise might resolve with 'dismiss' or never resolve if page reloaded.
    // If we are here, it means popup closed without success.
    throw new Error('Authorization cancelled');
  }

  // Parse result URL params manually
  const url = new URL(result.url);
  return exchangeCodeForToken(url, tokenEndpoint, verifier, dpopKey, publicJwk);
}

/**
 * Resumes OAuth flow from a redirect URL (called when Popup fails or on App Link open)
 */
export async function resumeOAuthFlow(url: string, tokenEndpoint: string): Promise<TokenResponse> {
  const verifier = await StorageService.secure.getItem(PKCE_VERIFIER_TAG);
  if (!verifier) {
    throw new Error("No PKCE verifier found. Session lost.");
  }

  const { privateKey: dpopKey, publicJwk } = await getDPoPKeyPair();
  return exchangeCodeForToken(new URL(url), tokenEndpoint, verifier, dpopKey, publicJwk);
}

export async function resolvePdsEndpointForDid(did: string): Promise<string | null> {
  try {
    if (did.startsWith('did:plc:')) {
      const res = await fetch(`${PLC_URL}/${did}`);
      if (!res.ok) {
        return null;
      }
      const doc = await res.json();
      if (!isValidDidDoc(doc)) {
        return null;
      }
      return getPdsEndpoint(doc) ?? null;
    }

    if (did.startsWith('did:web:')) {
      const didWeb = did.slice('did:web:'.length);
      const parts = didWeb.split(':').filter(Boolean);
      const host = parts.shift();
      if (!host) {
        return null;
      }
      const path = parts.length ? `/${parts.join('/')}` : '';
      const res = await fetch(`https://${host}${path}/.well-known/did.json`);
      if (!res.ok) {
        return null;
      }
      const doc = await res.json();
      if (!isValidDidDoc(doc)) {
        return null;
      }
      return getPdsEndpoint(doc) ?? null;
    }
  } catch (e) {
    console.warn('[OAuth] Failed to resolve PDS endpoint', e);
  }

  return null;
}

async function createPushedAuthorizationRequest(
  parEndpoint: string,
  params: URLSearchParams,
  dpopKey: CryptoKey,
  publicJwk: any
): Promise<string> {
  const performPar = async (nonce?: string) => {
    const dpopProof = await createDPoPProof(parEndpoint, 'POST', dpopKey, publicJwk, nonce);
    return fetch(parEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'DPoP': dpopProof,
      },
      body: params.toString(),
    });
  };

  let parRes = await performPar();

  if (parRes.status === 400 || parRes.status === 401) {
    const wwwAuth = parRes.headers.get('WWW-Authenticate') || '';
    const hasNonceError =
      wwwAuth.includes('error="use_dpop_nonce"') ||
      wwwAuth.includes("error='use_dpop_nonce'");
    const errorBody = await parRes.clone().json().catch(() => ({}));
    if (hasNonceError || errorBody.error === 'use_dpop_nonce') {
      const nonce = parRes.headers.get('DPoP-Nonce');
      if (nonce) {
        console.log('Retrying PAR with DPoP-Nonce:', nonce);
        parRes = await performPar(nonce);
      }
    }
  }

  if (!parRes.ok) {
    const txt = await parRes.text();
    const errorBody = await parRes.clone().json().catch(() => ({}));
    const err = new Error('Pushed authorization request failed: ' + txt) as Error & {
      code?: string;
      description?: string;
    };
    if (errorBody?.error) {
      err.code = String(errorBody.error);
      if (errorBody?.error_description) {
        err.description = String(errorBody.error_description);
      }
    }
    throw err;
  }

  const parJson = await parRes.json();
  if (!parJson.request_uri) {
    throw new Error('PAR response missing request_uri');
  }
  return parJson.request_uri;
}


async function exchangeCodeForToken(url: URL, tokenEndpoint: string, verifier: string, dpopKey: CryptoKey, publicJwk: any): Promise<TokenResponse> {
  const code = url.searchParams.get('code');
  const error = url.searchParams.get('error');
  const errorDescription = url.searchParams.get('error_description');

  if (error) {
    throw new Error(`OAuth Error: ${error} - ${errorDescription || 'No description provided'}`);
  }

  if (!code) throw new Error(`No auth code received. URL: ${url.toString()}`);

  // Helper to perform the fetch logic
  const performExchange = async (nonce?: string) => {
    const dpopProof = await createDPoPProof(tokenEndpoint, 'POST', dpopKey, publicJwk, nonce);

    let redirectUri = REDIRECT_URI;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      redirectUri = `${window.location.origin}/oauth`;
    }

    // Log the exchange attempt
    console.log('[OAuth] Exchanging code for token using URI:', redirectUri);
    console.log('[OAuth] Token exchange params:', { clientId: OAUTH_CLIENT_ID, redirectUri });

    return fetch(tokenEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'DPoP': dpopProof,
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: code,
        redirect_uri: redirectUri,
        client_id: OAUTH_CLIENT_ID,
        code_verifier: verifier,
      }).toString(),
    });
  };

  // Initial attempt
  let tokenRes = await performExchange();

  // Retry with nonce if requested
  if (tokenRes.status === 400 || tokenRes.status === 401) {
    const wwwAuth = tokenRes.headers.get('WWW-Authenticate') || '';
    const hasNonceError =
      wwwAuth.includes('error="use_dpop_nonce"') ||
      wwwAuth.includes("error='use_dpop_nonce'");
    const errorBody = await tokenRes.clone().json().catch(() => ({}));
    if (hasNonceError || errorBody.error === 'use_dpop_nonce') {
      const nonce = tokenRes.headers.get('DPoP-Nonce');
      if (nonce) {
        console.log('Retrying token exchange with DPoP-Nonce:', nonce);
        tokenRes = await performExchange(nonce);
      }
    }
  }

  if (!tokenRes.ok) {
    const txt = await tokenRes.text();
    console.error('Token Exchange Failed:', txt);
    throw new Error('Token exchange failed: ' + txt);
  }

  // Cleanup verifier
  if (Platform.OS === 'web') {
    await StorageService.secure.removeItem(PKCE_VERIFIER_TAG);
  }

  const tokenJson: TokenResponse = await tokenRes.json();
  if (!tokenJson.scope || !tokenJson.scope.split(' ').includes('atproto')) {
    throw new Error('OAuth token missing required atproto scope');
  }
  try {
    const payload: any = decodeJwt(tokenJson.access_token);
    const cnfJkt = payload?.cnf?.jkt;
    if (cnfJkt) {
      tokenJson.dpop_jkt = cnfJkt;
    }
  } catch (e) {
    console.warn('[OAuth] Failed to decode access token for cnf.jkt', e);
  }
  return tokenJson;
}

/**
 * Refreshes the OAuth access token using the refresh token.
 */
export async function refreshOAuthToken(refreshToken: string, tokenEndpoint: string, dpopKey: CryptoKey, publicJwk: any): Promise<TokenResponse> {
  const performRefresh = async (nonce?: string) => {
    const dpopProof = await createDPoPProof(tokenEndpoint, 'POST', dpopKey, publicJwk, nonce);

    return fetch(tokenEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'DPoP': dpopProof,
      },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
        client_id: OAUTH_CLIENT_ID,
      }).toString(),
    });
  };

  let tokenRes = await performRefresh();

  // Retry with nonce if requested
  if (tokenRes.status === 400 || tokenRes.status === 401) {
    const wwwAuth = tokenRes.headers.get('WWW-Authenticate') || '';
    const hasNonceError =
      wwwAuth.includes('error="use_dpop_nonce"') ||
      wwwAuth.includes("error='use_dpop_nonce'");
    const errorBody = await tokenRes.clone().json().catch(() => ({}));
    if (hasNonceError || errorBody.error === 'use_dpop_nonce') {
      const nonce = tokenRes.headers.get('DPoP-Nonce');
      if (nonce) {
        console.log('[OAuth] Retrying refresh with DPoP-Nonce:', nonce);
        tokenRes = await performRefresh(nonce);
      }
    } else {
      // Log non-nonce 400 errors
      console.error('[OAuth] Token refresh failed with status:', tokenRes.status);
      console.error('[OAuth] Error headers:', JSON.stringify(Object.fromEntries(tokenRes.headers.entries())));
      console.error('[OAuth] Error body:', JSON.stringify(errorBody));
    }
  }

  if (!tokenRes.ok) {
    const txt = await tokenRes.text();
    console.error('Token Refresh Failed:', txt);
    throw new Error('Token refresh failed: ' + txt);
  }

  const tokenJson: TokenResponse = await tokenRes.json();
  // Ensure we preserve the DPoP JKT mapping if possible, though it shouldn't change for the same key
  return tokenJson;
}


// ----------------------------------------------------------------------------
// Utilities
// ----------------------------------------------------------------------------

async function getRandomString(length: number): Promise<string> {
  const bytes = await Crypto.getRandomBytesAsync(length);
  // Convert to base64url compatible string manually or via buffer if available
  // Here using a simple mapping for simplicity in RN without Node Buffer
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

async function sha256Base64Url(text: string): Promise<string> {
  const digest = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    text,
    { encoding: Crypto.CryptoEncoding.BASE64 }
  );
  // Convert standard Base64 to Base64URL
  return digest.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// ----------------------------------------------------------------------------
// Agent Integration
// ----------------------------------------------------------------------------

/**
 * Applies OAuth tokens to the agent.
 * Note: Real implementation needs a fetch handler interceptor to sign EVERY request with DPoP.
 * For now, we are just setting the session to verify login works. 
 * FULL DPoP support on the Agent require wrapping the fetch handler.
 */
export async function applyOAuthToAgent(agent: BskyAgent, dpopJkt?: string) {
  const originalFetch = agent.sessionManager.fetch ?? globalThis.fetch;

  // Strict key retrieval: if dpopJkt is provided, we MUST find that exact key.
  let keyPair: { privateKey: CryptoKey, publicJwk: any };
  try {
    keyPair = await getDPoPKeyPair(dpopJkt ? { jkt: dpopJkt } : undefined);
  } catch (e) {
    console.error('[OAuth] Failed to retrieve DPoP key for signing:', e);
    // If we can't get the key, we can't sign. 
    // This usually means the session is invalid because the key was wiped or sync issue.
    throw e;
  }

  const { privateKey: dpopKey, publicJwk } = keyPair;

  const nonceCache = new Map<string, string>();
  const ReadableStreamRef = (globalThis as any).ReadableStream as typeof ReadableStream | undefined;

  agent.sessionManager.setFetch(async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = init == null && input instanceof Request ? input : new Request(input, init);
    const headers = new Headers(request.headers);
    const authHeader = headers.get('Authorization') ?? headers.get('authorization');
    const url = request.url;
    const origin = new URL(url).origin;

    const requestBody = request.body;
    const isStreamBody = ReadableStreamRef && requestBody instanceof ReadableStreamRef;
    const isSafeMethod = request.method === 'GET' || request.method === 'HEAD' || request.method === 'OPTIONS';
    const hasRetriableBody = !requestBody || isSafeMethod;
    const canRetry = !isStreamBody && hasRetriableBody;

    const buildAuth = (authValue: string) => {
      if (authValue.startsWith('Bearer ')) {
        const token = authValue.substring(7);
        return { token, authValue: `DPoP ${token}` };
      }
      if (authValue.startsWith('DPoP ')) {
        const token = authValue.substring(5);
        return { token, authValue };
      }
      return { token: undefined, authValue };
    };

    const performRequest = async (nonce?: string, overrideToken?: string) => {
      const finalHeaders = new Headers(headers);

      const currentAuthHeader = overrideToken ? `Bearer ${overrideToken}` : (headers.get('Authorization') ?? headers.get('authorization'));

      if (currentAuthHeader) {
        const { token, authValue } = buildAuth(currentAuthHeader);
        if (token) {
          const dpop = await createDPoPProof(url, request.method, dpopKey, publicJwk, nonce, token);
          finalHeaders.set('DPoP', dpop);
          finalHeaders.set('Authorization', authValue);
        }
      }

      const finalRequest = new Request(request, { headers: finalHeaders });
      return originalFetch(finalRequest);
    };

    const initialNonce = nonceCache.get(origin);
    let response = await performRequest(initialNonce);

    const nextNonce = response.headers.get('DPoP-Nonce');
    if (nextNonce && nextNonce !== initialNonce) {
      nonceCache.set(origin, nextNonce);
    }

    // Handle 401 / DPoP Nonce / Token Expiry
    if (canRetry && (response.status === 400 || response.status === 401)) {
      const wwwAuth = response.headers.get('WWW-Authenticate') || '';
      const hasNonceError =
        wwwAuth.includes('error="use_dpop_nonce"') ||
        wwwAuth.includes("error='use_dpop_nonce'");
      const errorBody = await response.clone().json().catch(() => ({}));

      // 1. DPoP Nonce Error
      if (hasNonceError || errorBody.error === 'use_dpop_nonce') {
        const nonce = response.headers.get('DPoP-Nonce');
        if (nonce) {
          console.log('[OAuth] Retrying with new DPoP Nonce:', nonce);
          response = await performRequest(nonce);

          // If it fails AGAIN with 401, it might be the token is actually expired despite nonce update
          if (response.status === 401) {
            // Fall through to Refresh logic
          } else {
            return response;
          }
        }
      }

      // 1b. AuthMissing (headers stripped or not applied)
      if (response.status === 401 && errorBody.error === 'AuthMissing') {
        const session = agent.sessionManager.session;
        if (session?.accessJwt && canRetry) {
          const fallbackNonce = nonceCache.get(origin);
          response = await performRequest(fallbackNonce, session.accessJwt);
          if (response.status !== 401) {
            return response;
          }
        }
      }

      // 2. Token Expired / Invalid
      // AtProto usually returns "AuthenticationRequired" or "ExpiredToken" for access token issues
      // But standard OAuth flows might just return generic 401 invalid_token
      if (response.status === 401) {
        console.log('[OAuth] 401 received, attempting token refresh...');
        const session = agent.sessionManager.session;
        if (session && session.refreshJwt && agent.sessionManager.pdsUrl) {
          try {
            // Re-read PDS URL (Token Endpoint usually at /oauth/token if standard, but AtProto has specific discovery)
            // For now assuming standard AtProto Oauth Location relative to PDS:
            // Actually the token endpoint should be stored or discovered. 
            // In session.tsx we don't store tokenEndpoint explicitly in session... 
            // We'll use the one from config for now or try to infer.
            // NOTE: Proper implementation should store endpoints in session.
            // Use the token endpoint derived from the current PDS URL
            const pdsUrl = agent.sessionManager.pdsUrl?.toString?.() ?? '';
            const endpoints = getOAuthEndpoints(pdsUrl);
            const newToken = await refreshOAuthToken(session.refreshJwt, endpoints.tokenEndpoint, dpopKey, publicJwk);

            console.log('[OAuth] Token refresh successful');

            // Update Agent Session
            await agent.resumeSession({
              ...session,
              accessJwt: newToken.access_token,
              refreshJwt: newToken.refresh_token ?? session.refreshJwt,
            });

            // Retry original request with NEW token
            // We need to pass the new token explicitly because headers object is stale
            response = await performRequest(nextNonce || undefined, newToken.access_token);

          } catch (refreshErr) {
            console.error('[OAuth] Parse/Refresh failed:', refreshErr);
            // If refresh fails, we can't do anything, let the 401 propagate
          }
        }
      }
    }

    return response;
  });
}
