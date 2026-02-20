import { Platform } from 'react-native';
import { createUploadTask, FileSystemUploadType } from 'expo-file-system/legacy';
import type { BskyAgent, ComAtprotoRepoUploadBlob } from '@atproto/api';

type UploadInput = string | Blob;

type UploadOptions = {
  agent: BskyAgent;
  input: UploadInput;
  encoding?: string;
  onProgress?: (progress: number) => void;
};

async function inputToBlob(input: UploadInput): Promise<Blob> {
  if (input instanceof Blob) return input;

  if (typeof input === 'string') {
    if (input.startsWith('file:') || input.startsWith('blob:') || input.startsWith('data:') || input.startsWith('http')) {
      const res = await fetch(input);
      return await res.blob();
    }
  }

  throw new TypeError(`Invalid upload input: ${typeof input}`);
}

export async function uploadBlobWithProgress({
  agent,
  input,
  encoding,
  onProgress,
}: UploadOptions): Promise<ComAtprotoRepoUploadBlob.Response> {
  const dispatchUrl = agent.dispatchUrl?.toString?.() ?? agent.service?.toString?.();
  if (!dispatchUrl) {
    throw new Error('Missing agent dispatch URL');
  }

  const url = new URL('/xrpc/com.atproto.repo.uploadBlob', dispatchUrl).toString();
  const accessJwt = agent.session?.accessJwt;
  if (!accessJwt) {
    throw new Error('Missing auth token for upload');
  }

  if (Platform.OS === 'web') {
    const blob = await inputToBlob(input);
    const responseData = await new Promise<ComAtprotoRepoUploadBlob.Response>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', url, true);
      xhr.setRequestHeader('Authorization', `Bearer ${accessJwt}`);
      if (encoding) {
        xhr.setRequestHeader('Content-Type', encoding);
      }
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          onProgress?.(event.loaded / event.total);
        }
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const data = JSON.parse(xhr.responseText);
            resolve({ success: true, data, headers: {} as any });
          } catch (err) {
            reject(err);
          }
        } else {
          reject(new Error(`Upload failed: ${xhr.status}`));
        }
      };
      xhr.onerror = () => reject(new Error('Upload failed'));
      xhr.send(blob);
    });

    return responseData;
  }

  if (typeof input !== 'string') {
    throw new Error('Native uploads require a file URI');
  }

  const uploadTask = createUploadTask(
    url,
    input,
    {
      headers: {
        Authorization: `Bearer ${accessJwt}`,
        'content-type': encoding ?? 'application/octet-stream',
      },
      httpMethod: 'POST',
      uploadType: FileSystemUploadType.BINARY_CONTENT,
    },
    (progress) => {
      if (progress.totalBytesExpectedToSend > 0) {
        onProgress?.(progress.totalBytesSent / progress.totalBytesExpectedToSend);
      }
    },
  );

  const res = await uploadTask.uploadAsync();
  if (!res?.body) {
    throw new Error('Upload failed: empty response');
  }

  const parsed = JSON.parse(res.body);
  return { success: true, data: parsed, headers: {} as any };
}

