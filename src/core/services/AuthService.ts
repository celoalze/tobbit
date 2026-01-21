import { ISocialAgent } from "@/core/interfaces/ISocialAgent";
import { AtpSessionData } from "@atproto/api";
import { z } from "zod";
import { LoggerService } from "@/core/services/LoggerService";

// Validation Schemas
const LoginSchema = z.object({
    identifier: z.string().min(1, "Handle or email is required"),
    password: z.string().min(1, "Password is required"),
    serviceUrl: z.string().url().optional(),
});

export class AuthService {
    constructor(private adapter: ISocialAgent) { }

    async login(identifier: string, password: string, serviceUrl?: string): Promise<AtpSessionData> {
        try {
            // Validate input
            LoginSchema.parse({ identifier, password, serviceUrl });

            LoggerService.info(`Attempting login for user: ${identifier} on ${serviceUrl || 'default PDS'}`);
            
            const session = await this.adapter.login(identifier, password, serviceUrl);
            
            LoggerService.info("Login successful");
            return session;
        } catch (error: any) {
            LoggerService.error("Login failed", error);
            throw error; // Let the UI handle the specific error display
        }
    }

    async logout(): Promise<void> {
        try {
            await this.adapter.logout();
            LoggerService.info("Logout successful");
        } catch (error) {
            LoggerService.error("Logout failed", error);
            throw error;
        }
    }
}
