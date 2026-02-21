import { Platform } from 'react-native';
import { AppBskyDraftDefs, BskyAgent } from '@atproto/api';
import {
  copyAsync,
  documentDirectory,
  EncodingType,
  getInfoAsync,
  makeDirectoryAsync,
  writeAsStringAsync,
} from 'expo-file-system/legacy';
import { StorageService } from '@/core/services/StorageService';
import { APP_ID } from '@/core/config';

export type DraftImage = {
  uri: string;
  mimeType: string;
};

export type DraftVideo = {
  uri: string;
  mimeType: string;
  thumbnail?: string;
};

export type Draft = {
  id: string;
  text: string;
  images: DraftImage[];
  videos: DraftVideo[];
  createdAt: string;
  updatedAt: string;
};

const DEVICE_ID_KEY = `${APP_ID}_device_id`;
const DRAFT_MEDIA_DIR = documentDirectory ? `${documentDirectory}tobbit-draft-media/` : null;

async function getDeviceId(): Promise<string> {
  try {
    const existing = await StorageService.general.getItem(DEVICE_ID_KEY);
    if (existing) return existing;
  } catch {
    // ignore
  }

  const generated = `device_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  try {
    await StorageService.general.setItem(DEVICE_ID_KEY, generated);
  } catch {
    // ignore
  }
  return generated;
}

function getDeviceName() {
  return `Tobbit ${Platform.OS}`.slice(0, 100);
}

function encodeLocalRef(kind: 'image' | 'video', mimeType: string, uri: string) {
  return `${kind}:${mimeType}:${encodeURIComponent(uri)}`;
}

function decodeLocalRef(
  kind: 'image' | 'video',
  path: string,
): { uri: string; mimeType: string } {
  if (path.startsWith(`${kind}:`)) {
    const parts = path.split(':');
    if (parts.length >= 3) {
      const mimeType = parts[1] || (kind === 'video' ? 'video/mp4' : 'image/jpeg');
      const uri = decodeURIComponent(parts.slice(2).join(':'));
      return { uri, mimeType };
    }
  }

  return {
    uri: path,
    mimeType: kind === 'video' ? 'video/mp4' : 'image/jpeg',
  };
}

async function ensureDraftMediaDir() {
  if (!DRAFT_MEDIA_DIR) return false;
  try {
    const info = await getInfoAsync(DRAFT_MEDIA_DIR);
    if (!info.exists) {
      await makeDirectoryAsync(DRAFT_MEDIA_DIR, { intermediates: true });
    }
    return true;
  } catch (e) {
    console.warn('[Drafts] Failed to prepare media directory', e);
    return false;
  }
}

function mimeToExt(mimeType: string, kind: 'image' | 'video') {
  const value = mimeType.toLowerCase();
  if (value.includes('jpeg') || value.includes('jpg')) return 'jpg';
  if (value.includes('png')) return 'png';
  if (value.includes('webp')) return 'webp';
  if (value.includes('webm')) return 'webm';
  if (value.includes('mpeg')) return 'mpeg';
  if (value.includes('quicktime')) return 'mov';
  if (value.includes('mp4')) return 'mp4';
  return kind === 'video' ? 'mp4' : 'jpg';
}

function bytesToBase64(bytes: Uint8Array): string {
  const globalBuffer = (globalThis as any).Buffer;
  if (globalBuffer?.from) {
    return globalBuffer.from(bytes).toString('base64');
  }

  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    for (let j = 0; j < chunk.length; j++) {
      binary += String.fromCharCode(chunk[j]);
    }
  }
  return btoa(binary);
}

async function persistMediaUri(
  kind: 'image' | 'video',
  uri: string,
  mimeType: string,
): Promise<string> {
  if (!uri) return uri;
  if (DRAFT_MEDIA_DIR && uri.startsWith(DRAFT_MEDIA_DIR)) return uri;

  const canPersist = await ensureDraftMediaDir();
  if (!canPersist) return uri;

  const ext = mimeToExt(mimeType, kind);
  const fileName = `${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`;
  if (!DRAFT_MEDIA_DIR) return uri;
  const targetUri = `${DRAFT_MEDIA_DIR}${fileName}`;

  try {
    if (uri.startsWith('file://')) {
      await copyAsync({ from: uri, to: targetUri });
      return targetUri;
    }

    const dataUriMatch = uri.match(/^data:([^;]+);base64,(.+)$/);
    if (dataUriMatch?.[2]) {
      await writeAsStringAsync(targetUri, dataUriMatch[2], { encoding: EncodingType.Base64 });
      return targetUri;
    }

    const res = await fetch(uri);
    const blob = await res.blob();
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const base64 = bytesToBase64(bytes);
    await writeAsStringAsync(targetUri, base64, { encoding: EncodingType.Base64 });
    return targetUri;
  } catch (e) {
    console.warn('[Drafts] Failed to persist media URI, keeping original', { uri, e });
    return uri;
  }
}

async function draftToServer(draft: Draft, deviceId: string): Promise<AppBskyDraftDefs.Draft> {
  const post: AppBskyDraftDefs.DraftPost = {
    $type: 'app.bsky.draft.defs#draftPost',
    text: draft.text ?? '',
  };

  if (draft.images.length > 0) {
    const persistedImages = await Promise.all(
      draft.images.map(async (img) => {
        const mimeType = img.mimeType || 'image/jpeg';
        const stableUri = await persistMediaUri('image', img.uri, mimeType);
        return { stableUri, mimeType };
      }),
    );
    post.embedImages = persistedImages.map((img) => ({
      $type: 'app.bsky.draft.defs#draftEmbedImage',
      localRef: {
        $type: 'app.bsky.draft.defs#draftEmbedLocalRef',
        path: encodeLocalRef('image', img.mimeType, img.stableUri),
      },
      alt: '',
    }));
  }

  if (draft.videos.length > 0) {
    const vid = draft.videos[0];
    const mimeType = vid.mimeType || 'video/mp4';
    const stableUri = await persistMediaUri('video', vid.uri, mimeType);
    post.embedVideos = [
      {
        $type: 'app.bsky.draft.defs#draftEmbedVideo',
        localRef: {
          $type: 'app.bsky.draft.defs#draftEmbedLocalRef',
          path: encodeLocalRef('video', mimeType, stableUri),
        },
        alt: '',
      },
    ];
  }

  return {
    $type: 'app.bsky.draft.defs#draft',
    deviceId,
    deviceName: getDeviceName(),
    posts: [post],
  };
}

function serverViewToDraft(view: AppBskyDraftDefs.DraftView): Draft {
  const post = view.draft.posts[0];
  const images: DraftImage[] = [];
  const videos: DraftVideo[] = [];

  if (post?.embedImages?.length) {
    for (const img of post.embedImages) {
      const { uri, mimeType } = decodeLocalRef('image', img.localRef.path);
      images.push({ uri, mimeType });
    }
  }

  if (post?.embedVideos?.length) {
    const vid = post.embedVideos[0];
    const { uri, mimeType } = decodeLocalRef('video', vid.localRef.path);
    videos.push({ uri, mimeType });
  }

  return {
    id: view.id,
    text: post?.text ?? '',
    images,
    videos,
    createdAt: view.createdAt,
    updatedAt: view.updatedAt,
  };
}

export async function fetchDrafts(agent?: BskyAgent): Promise<Draft[]> {
  if (!agent) return [];
  const drafts: Draft[] = [];
  let cursor: string | undefined = undefined;

  try {
    do {
      const res = await agent.app.bsky.draft.getDrafts({ limit: 50, cursor });
      const pageDrafts = res.data.drafts.map(serverViewToDraft);
      drafts.push(...pageDrafts);
      cursor = res.data.cursor;
    } while (cursor);
  } catch (e) {
    console.warn('[Drafts] Failed to fetch drafts', e);
  }

  return drafts;
}

export async function createDraft(agent: BskyAgent, draft: Draft): Promise<string | null> {
  try {
    const deviceId = await getDeviceId();
    const serverDraft = await draftToServer(draft, deviceId);
    const res = await agent.app.bsky.draft.createDraft({ draft: serverDraft });
    return res.data.id ?? null;
  } catch (e) {
    console.warn('[Drafts] Failed to create draft', e);
    return null;
  }
}

export async function updateDraft(
  agent: BskyAgent,
  draftId: string,
  draft: Draft,
): Promise<boolean> {
  try {
    const deviceId = await getDeviceId();
    const serverDraft = await draftToServer(draft, deviceId);
    await agent.app.bsky.draft.updateDraft({
      draft: {
        $type: 'app.bsky.draft.defs#draftWithId',
        id: draftId,
        draft: serverDraft,
      },
    });
    return true;
  } catch (e) {
    console.warn('[Drafts] Failed to update draft', e);
    return false;
  }
}

export async function deleteDraft(agent: BskyAgent, draftId: string): Promise<boolean> {
  try {
    await agent.app.bsky.draft.deleteDraft({ id: draftId });
    return true;
  } catch (e) {
    console.warn('[Drafts] Failed to delete draft', e);
    return false;
  }
}
