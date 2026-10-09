import type { BskyAgent } from '@atproto/api';
import { DM_SERVICE_HEADERS } from '@/core/config';
import { mergedAbortWithTimeout } from '@/core/utils/concurrency';

export const chatApi = {
    async listConvos(agent: BskyAgent, params?: { limit?: number; cursor?: string }) {
        const res = await agent.chat.bsky.convo.listConvos(params, {
            headers: DM_SERVICE_HEADERS,
        });
        return res.data;
    },

    async getConvo(agent: BskyAgent, params: { convoId: string }) {
        const res = await agent.chat.bsky.convo.getConvo(params, {
            headers: DM_SERVICE_HEADERS,
        });
        return res.data;
    },

    async getConvoForMembers(agent: BskyAgent, params: { members: string[] }) {
        const res = await agent.chat.bsky.convo.getConvoForMembers(params, {
            headers: DM_SERVICE_HEADERS,
        });
        return res.data;
    },

    async getMessages(agent: BskyAgent, params: { convoId: string; limit?: number; cursor?: string }) {
        const res = await agent.chat.bsky.convo.getMessages(params, {
            headers: DM_SERVICE_HEADERS,
        });
        return res.data;
    },

    async sendMessage(agent: BskyAgent, params: { convoId: string; text: string; facets?: any[]; replyTo?: string }) {
        const res = await agent.chat.bsky.convo.sendMessage(
            {
                convoId: params.convoId,
                message: {
                    text: params.text,
                    facets: params.facets,
                    replyTo: params.replyTo ? { messageId: params.replyTo } : undefined,
                },
            },
            {
                headers: DM_SERVICE_HEADERS,
                encoding: 'application/json',
            }
        );
        return res.data;
    },

    async updateRead(agent: BskyAgent, params: { convoId: string; messageId?: string }) {
        const res = await agent.chat.bsky.convo.updateRead(params, {
            headers: DM_SERVICE_HEADERS,
            encoding: 'application/json',
        });
        return res.data;
    },

    async deleteMessageForSelf(agent: BskyAgent, params: { convoId: string; messageId: string }) {
        const res = await agent.chat.bsky.convo.deleteMessageForSelf(params, {
            headers: DM_SERVICE_HEADERS,
            encoding: 'application/json',
        });
        return res.data;
    },

    async listConvoRequests(agent: BskyAgent, params?: { limit?: number; cursor?: string }) {
        const res = await agent.chat.bsky.convo.listConvoRequests(params, {
            headers: DM_SERVICE_HEADERS,
        });
        return res.data;
    },

    async acceptConvo(agent: BskyAgent, params: { convoId: string }) {
        const res = await agent.chat.bsky.convo.acceptConvo(params, {
            headers: DM_SERVICE_HEADERS,
            encoding: 'application/json',
        });
        return res.data;
    },

    async leaveConvo(agent: BskyAgent, params: { convoId: string }) {
        const res = await agent.chat.bsky.convo.leaveConvo(params, {
            headers: DM_SERVICE_HEADERS,
            encoding: 'application/json',
        });
        return res.data;
    },

    async getUnreadCounts(agent: BskyAgent) {
        const res = await agent.chat.bsky.convo.getUnreadCounts({}, {
            headers: DM_SERVICE_HEADERS,
        });
        return res.data;
    },

    async getLog(agent: BskyAgent, params?: { cursor?: string }, signal?: AbortSignal) {
        const request = mergedAbortWithTimeout(10000, signal);
        try {
            const res = await agent.chat.bsky.convo.getLog(params, {
                headers: DM_SERVICE_HEADERS,
                signal: request.signal,
            });
            return res.data;
        } finally {
            request.cleanup();
        }
    },

    async getActorDeclaration(agent: BskyAgent, did: string) {
        const res = await agent.com.atproto.repo.getRecord({
            repo: did,
            collection: 'chat.bsky.actor.declaration',
            rkey: 'self',
        });
        return res.data.value as { allowIncoming: string; allowGroupInvites?: string };
    },

    async putActorDeclaration(agent: BskyAgent, params: { did: string; allowIncoming: string; allowGroupInvites: string }) {
        const res = await agent.com.atproto.repo.putRecord({
            repo: params.did,
            collection: 'chat.bsky.actor.declaration',
            rkey: 'self',
            record: {
                $type: 'chat.bsky.actor.declaration',
                allowIncoming: params.allowIncoming,
                allowGroupInvites: params.allowGroupInvites,
            },
        });
        return res.data;
    },

    async createGroup(agent: BskyAgent, params: { name: string; members: string[] }) {
        const res = await agent.chat.bsky.group.createGroup(params, {
            headers: DM_SERVICE_HEADERS,
            encoding: 'application/json',
        });
        return res.data;
    },

    async muteConvo(agent: BskyAgent, params: { convoId: string }) {
        const res = await agent.chat.bsky.convo.muteConvo(params, {
            headers: DM_SERVICE_HEADERS,
            encoding: 'application/json',
        });
        return res.data;
    },

    async unmuteConvo(agent: BskyAgent, params: { convoId: string }) {
        const res = await agent.chat.bsky.convo.unmuteConvo(params, {
            headers: DM_SERVICE_HEADERS,
            encoding: 'application/json',
        });
        return res.data;
    },

    async lockConvo(agent: BskyAgent, params: { convoId: string }) {
        const res = await agent.chat.bsky.convo.lockConvo(params, {
            headers: DM_SERVICE_HEADERS,
            encoding: 'application/json',
        });
        return res.data;
    },

    async unlockConvo(agent: BskyAgent, params: { convoId: string }) {
        const res = await agent.chat.bsky.convo.unlockConvo(params, {
            headers: DM_SERVICE_HEADERS,
            encoding: 'application/json',
        });
        return res.data;
    },

    async editGroup(agent: BskyAgent, params: { convoId: string; name: string }) {
        const res = await agent.chat.bsky.group.editGroup(params, {
            headers: DM_SERVICE_HEADERS,
            encoding: 'application/json',
        });
        return res.data;
    },

    async addMembers(agent: BskyAgent, params: { convoId: string; members: string[] }) {
        const res = await agent.chat.bsky.group.addMembers(params, {
            headers: DM_SERVICE_HEADERS,
            encoding: 'application/json',
        });
        return res.data;
    },

    async removeMembers(agent: BskyAgent, params: { convoId: string; members: string[] }) {
        const res = await agent.chat.bsky.group.removeMembers(params, {
            headers: DM_SERVICE_HEADERS,
            encoding: 'application/json',
        });
        return res.data;
    },

    async createJoinLink(agent: BskyAgent, params: { convoId: string; joinRule: 'anyone' | 'none'; requireApproval: boolean }) {
        const res = await agent.chat.bsky.group.createJoinLink(params, {
            headers: DM_SERVICE_HEADERS,
            encoding: 'application/json',
        });
        return res.data;
    },

    async disableJoinLink(agent: BskyAgent, params: { convoId: string }) {
        const res = await agent.chat.bsky.group.disableJoinLink(params, {
            headers: DM_SERVICE_HEADERS,
            encoding: 'application/json',
        });
        return res.data;
    },

    async getJoinLinkPreviews(agent: BskyAgent, params: { codes: string[] }) {
        const res = await agent.chat.bsky.group.getJoinLinkPreviews(params, {
            headers: DM_SERVICE_HEADERS,
        });
        return res.data;
    },

    async requestJoin(agent: BskyAgent, params: { code: string }) {
        const res = await agent.chat.bsky.group.requestJoin(params, {
            headers: DM_SERVICE_HEADERS,
            encoding: 'application/json',
        });
        return res.data;
    },

    async addReaction(agent: BskyAgent, params: { convoId: string; messageId: string; value: string }) {
        const res = await agent.chat.bsky.convo.addReaction(params, {
            headers: DM_SERVICE_HEADERS,
            encoding: 'application/json',
        });
        return res.data;
    },

    async removeReaction(agent: BskyAgent, params: { convoId: string; messageId: string; value: string }) {
        const res = await agent.chat.bsky.convo.removeReaction(params, {
            headers: DM_SERVICE_HEADERS,
            encoding: 'application/json',
        });
        return res.data;
    },
};
