import { AtpSessionData, AtpSessionEvent } from "@atproto/api";

export interface ISocialAgent {
    // Session Management
    login(identifier: string, password: string, serviceUrl?: string): Promise<AtpSessionData>;
    resumeSession(session: AtpSessionData): Promise<void>;
    logout(): Promise<void>;
    hasSession(): boolean;
    getSession(): AtpSessionData | undefined;

    // Core Access
    // We expose the raw agent for now to allow incremental refactoring,
    // but ideally methods should be abstracted here.
    getRawAgent(): any;
}
