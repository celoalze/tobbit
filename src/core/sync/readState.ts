import { BskyAgent } from "@atproto/api";

// The shape of the read state object
export type ChannelState = {
  lastRead: string; // ISO string of the last read post's indexedAt
  lastReadUri: string; // URI of the last read post
};

export type ReadState = {
  globalLastRead?: string; // ISO string for "Mark All as Read" baseline
  channels: {
    [did: string]: ChannelState;
  };
};

import { APP_ID } from "@core/config";

const PREFERENCES_KEY = `app.${APP_ID}.readState`;

export const loadReadState = async (agent: BskyAgent): Promise<ReadState> => {
  try {
    // Attempt to fetch from custom collection in user's repo
    // Note: some hosted PDS instances might reject unknown collections, but self-hosted or relaxed PDSs will accept.
    // If this fails, we might need a backup strategy or the user needs a compatible PDS.
    // We use a specific collection name for the app.
    const COLLECTION = `app.${APP_ID}.readstate`;
    console.log('[ReadState] Loading from collection:', COLLECTION);
    const RKEY = 'self';

    try {
      const { data } = await agent.com.atproto.repo.getRecord({
        repo: agent.session?.did || '',
        collection: COLLECTION,
        rkey: RKEY,
      });
      if (data.value && typeof data.value === 'object' && 'state' in data.value) {
        console.log('[ReadState] Successfully loaded from repo');
        return (data.value as any).state as ReadState;
      } else {
        console.log('[ReadState] Record found but empty or invalid format', data.value);
      }
    } catch (e: any) {
      // If record doesn't exist, return empty
      if (e.status !== 404) {
        console.warn('Error loading read state from repo:', e);
      } else {
        console.log('[ReadState] No remote record found (404), starting fresh.');
      }
    }
    return { channels: {} };
  } catch (error) {
    console.error('Failed to load read state:', error);
    return { channels: {} };
  }
};

export const loadReadStateRecord = async (
  agent: BskyAgent
): Promise<{ state: ReadState; updatedAt?: string }> => {
  try {
    const COLLECTION = `app.${APP_ID}.readstate`;
    const RKEY = 'self';
    const { data } = await agent.com.atproto.repo.getRecord({
      repo: agent.session?.did || '',
      collection: COLLECTION,
      rkey: RKEY,
    });
    const raw = data.value as any;
    if (raw && typeof raw === 'object' && 'state' in raw) {
      return { state: raw.state as ReadState, updatedAt: raw.updatedAt };
    }
    return { state: { channels: {} } };
  } catch (e: any) {
    if (e.status !== 404) {
      console.warn('Error loading read state record from repo:', e);
    }
    return { state: { channels: {} } };
  }
};

export const saveReadState = async (
  agent: BskyAgent,
  readState: ReadState
): Promise<void> => {
  try {
    const COLLECTION = `app.${APP_ID}.readstate`;
    console.log('[ReadState] Loading from collection:', COLLECTION);
    const RKEY = 'self';

    // We write a simple record. $type is optional if we bypass validation or if the PDS is lenient?
    // Usually we need a $type. Since we don't have a registered lexicon, we might omit it or use a custom one.
    // Let's try sending the record.
    await agent.com.atproto.repo.putRecord({
      repo: agent.session?.did || '',
      collection: COLLECTION,
      rkey: RKEY,
      record: {
        $type: COLLECTION,
        state: readState,
        updatedAt: new Date().toISOString()
      },
      validate: false // Important! Skip lexicon validation on client (and hope PDS skips or accepts)
    });
    console.log('[ReadState] Successfully saved to repo');
  } catch (error) {
    console.error('Failed to save read state:', error);
    throw error;
  }
};
