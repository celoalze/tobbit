import { ISocialAgent } from "@/core/interfaces/ISocialAgent";
import { AppBskyActorDefs } from "@atproto/api";
import { LoggerService } from "@/core/services/LoggerService";
import { upsertProfileCache } from "@/core/state/profileCache";

export class ProfileService {
    constructor(private adapter: ISocialAgent) { }

    async getProfile(actor: string): Promise<AppBskyActorDefs.ProfileViewDetailed> {
        try {
            const agent = this.adapter.getRawAgent();
            const { data } = await agent.getProfile({ actor });
            upsertProfileCache(data);
            return data;
        } catch (error) {
            LoggerService.error(`Failed to fetch profile for ${actor}`, error);
            throw error;
        }
    }

    async getFollows(params: { actor: string; limit?: number; cursor?: string }): Promise<{ subject: AppBskyActorDefs.ProfileView; follows: AppBskyActorDefs.ProfileView[]; cursor?: string }> {
        try {
            const agent = this.adapter.getRawAgent();
            const { data } = await agent.getFollows(params);
            upsertProfileCache(data.subject);
            data.follows?.forEach((profile: AppBskyActorDefs.ProfileView) => upsertProfileCache(profile));
            return data;
        } catch (error) {
            LoggerService.error(`Failed to fetch follows for ${params.actor}`, error);
            throw error;
        }
    }

    async getFollowers(params: { actor: string; limit?: number; cursor?: string }): Promise<{ subject: AppBskyActorDefs.ProfileView; followers: AppBskyActorDefs.ProfileView[]; cursor?: string }> {
        try {
            const agent = this.adapter.getRawAgent();
            const { data } = await agent.getFollowers(params);
            upsertProfileCache(data.subject);
            data.followers?.forEach((profile: AppBskyActorDefs.ProfileView) => upsertProfileCache(profile));
            return data;
        } catch (error) {
             LoggerService.error(`Failed to fetch followers for ${params.actor}`, error);
            throw error;
        }
    }
    
    async follow(did: string, declarationCid?: string): Promise<{ uri: string; cid: string }> {
        try {
            const agent = this.adapter.getRawAgent();
            const { data } = await agent.follow(did);
            return data;
        } catch (error) {
             LoggerService.error(`Failed to follow ${did}`, error);
            throw error;
        }
    }

    async unfollow(followUri: string): Promise<void> {
        try {
            const agent = this.adapter.getRawAgent();
            await agent.deleteFollow(followUri);
        } catch (error) {
             LoggerService.error(`Failed to unfollow ${followUri}`, error);
            throw error;
        }
    }
}
