import { ISocialAgent } from "@/core/interfaces/ISocialAgent";
import { AppBskyFeedDefs } from "@atproto/api";
import { LoggerService } from "@/core/services/LoggerService";
import { filterFeedItemsForApp } from "@/core/services/ContentFilterService";

export class FeedService {
    constructor(private adapter: ISocialAgent) { }

    async getTimeline(params: { limit?: number; cursor?: string }): Promise<{ feed: AppBskyFeedDefs.FeedViewPost[]; cursor?: string }> {
        try {
            const agent = this.adapter.getRawAgent(); // Temporary until we fully abstract getTimeline in interface
            const { data } = await agent.getTimeline(params);
            
            if (!data.feed) {
                throw new Error("Invalid feed response");
            }

            return {
                feed: filterFeedItemsForApp(data.feed),
                cursor: data.cursor
            };
        } catch (error) {
            LoggerService.error("Failed to fetch timeline", error);
            throw error;
        }
    }

    async getAuthorFeed(params: { actor: string; limit?: number; cursor?: string }): Promise<{ feed: AppBskyFeedDefs.FeedViewPost[]; cursor?: string }> {
         try {
            const agent = this.adapter.getRawAgent();
            const { data } = await agent.getAuthorFeed(params);
            return {
                feed: filterFeedItemsForApp(data.feed),
                cursor: data.cursor
            };
        } catch (error) {
            LoggerService.error(`Failed to fetch author feed for ${params.actor}`, error);
            throw error;
        }
    }
}
