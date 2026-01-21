import { BskyAgent, AtpSessionData, AtpSessionEvent } from "@atproto/api";
import { ISocialAgent } from "@/core/interfaces/ISocialAgent";
import { DEFAULT_PDS, PLC_URL } from "@/core/config";
import { StorageService } from "@/core/services/StorageService";
import { APP_ID } from "@core/config";
import { LoggerService } from "@/core/services/LoggerService";

const SESSION_STORAGE_KEY = `${APP_ID}_session`;

export class BlueskyAdapter implements ISocialAgent {
    private agent: BskyAgent;
    public publicAgent: BskyAgent;
    private persistSessionHandler = (evt: string, session?: any) => {
        if (session) {
            console.log('[BlueskyAdapter] Persisting session:', evt);
            StorageService.secure.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
        } else {
            console.log('[BlueskyAdapter] Clearing session:', evt);
            StorageService.secure.removeItem(SESSION_STORAGE_KEY);
        }
    };

    constructor(serviceUrl: string = DEFAULT_PDS) {
        this.agent = new BskyAgent({
            service: serviceUrl,
            plcUrl: PLC_URL,
            persistSession: this.persistSessionHandler,
        });

        this.publicAgent = new BskyAgent({
            service: "https://public.api.bsky.app", // Use hardcoded public PDS or import PUBLIC_PDS if available in config
            plcUrl: PLC_URL,
        });

        // Setup simple error handling wrapper for xrpc requests if possible,
        // or ensure that methods that use the agent handle it.
        // BskyAgent doesn't expose a simple middleware API for requests,
        // so we wrap critical methods or rely on Service layer to catch.
        // However, we can intercept token refresh failures here if needed.
    }

    getRawAgent(): BskyAgent {
        return this.agent;
    }

    /**
     * Handles common API errors like 401 (Unauthorized) or 429 (Rate Limit)
     * This method doesn't intercept requests automatically (Agent limitation),
     * but provides a utility for Services to use.
     */
    static handleApiError(error: any) {
        if (error.status === 401 || error.error === 'AuthenticationRequired') {
            LoggerService.warn("API Error: Unauthorized (401). Session might be expired.");
            // Potentially trigger logout event or UI prompt
        } else if (error.status === 429) {
            LoggerService.warn("API Error: Rate Limit Exceeded (429).");
        }
        throw error;
    }

    async login(identifier: string, password: string, serviceUrl?: string): Promise<AtpSessionData> {
        if (serviceUrl && serviceUrl !== this.agent.service.toString()) {
            // Re-instantiate if service URL changes
            this.agent = new BskyAgent({
                service: serviceUrl,
                plcUrl: PLC_URL,
                persistSession: this.persistSessionHandler,
            });
        }

        try {
            const { data } = await this.agent.login({ identifier, password });

            // Ensure serviceUrl is saved in the session data for persistence
            const sessionWithService = { ...data, serviceUrl: this.agent.service.toString() };

            // Trigger manual persistence since agent.login might not trigger persistSession with the custom field immediately
            await StorageService.secure.setItem(SESSION_STORAGE_KEY, JSON.stringify(sessionWithService));

            return sessionWithService;
        } catch (error) {
            BlueskyAdapter.handleApiError(error);
            throw error; // unreachable due to re-throw
        }
    }

    async resumeSession(session: AtpSessionData): Promise<void> {
        // Check if we need to switch PDS based on saved session
        const savedServiceUrl = (session as any).serviceUrl;
        if (savedServiceUrl && savedServiceUrl !== this.agent.service.toString()) {
            this.agent = new BskyAgent({
                service: savedServiceUrl,
                plcUrl: PLC_URL,
                persistSession: this.persistSessionHandler,
            });
        }
        try {
            await this.agent.resumeSession(session);
        } catch (error) {
            LoggerService.error("Failed to resume session", error);
            // If resume fails (e.g. invalid refresh token), we should clear session
            await this.logout();
            throw error;
        }
    }

    async logout(): Promise<void> {
        // Try/catch because logout might fail if network is down, but we still want to clear local state
        try {
            await this.agent.logout();
        } catch (e) {
            console.warn("Agent logout failed, clearing local session anyway", e);
        }
        await StorageService.secure.removeItem(SESSION_STORAGE_KEY);
    }

    hasSession(): boolean {
        return this.agent.hasSession;
    }

    getSession(): AtpSessionData | undefined {
        return this.agent.session;
    }

    hydrateOAuthSession(session: { accessJwt: string; refreshJwt: string; handle: string; did: string; email?: string; service?: string }): void {
        const serviceUrl = session.service ?? DEFAULT_PDS;
        this.agent.sessionManager.session = {
            accessJwt: session.accessJwt,
            refreshJwt: session.refreshJwt || '',
            handle: session.handle,
            did: session.did,
            email: session.email,
            active: true,
        };
        try {
            this.agent.sessionManager.pdsUrl = new URL(serviceUrl);
        } catch (e) {
            console.warn('[BlueskyAdapter] Invalid service URL for OAuth session', e);
        }
    }
}
