import { DEFAULT_PDS, WHITELISTED_VIDEO_DOMAINS } from "@core/config";

/**
 * Utility functions for handling Bluesky video URLs and playback
 */

export interface BlueskyVideo {
  url?: string;
  ref?: {
    $link?: string;
    href?: string;
  };
  thumb?: string | { ref?: { $link?: string; href?: string } };
  preview?: string | { ref?: { $link?: string; href?: string } };
  thumbnail?: string | { ref?: { $link?: string; href?: string } };
  image?: string | { ref?: { $link?: string; href?: string } };
  duration?: number;
  $type?: string;
  alt?: string;
  src?: string;
}

/**
 * Extract video URL from Bluesky video object
 */
export function extractVideoUrl(video: BlueskyVideo): string | null {
  if (!video) return null;

  // Try different URL structures
  if (video.url) return video.url;
  if (video.ref?.$link) return video.ref.$link;
  if (video.ref?.href) return video.ref.href;
  if (video.alt) return video.alt;
  if (video.src) return video.src;

  return null;
}

/**
 * Extract thumbnail URL from Bluesky video object
 */
export function extractThumbnailUrl(video: BlueskyVideo): string | null {
  if (!video) return null;

  // Handle cases where fields are simple strings first
  if (typeof video.thumb === 'string') return video.thumb;
  if (typeof video.preview === 'string') return video.preview;
  if (typeof video.thumbnail === 'string') return video.thumbnail;
  if (typeof video.image === 'string') return video.image;

  // Handle object-based thumbnail variations
  if (
    video.thumb &&
    typeof video.thumb === 'object' &&
    (video.thumb as any).ref?.$link
  ) {
    return (video.thumb as any).ref.$link;
  }

  return null;
}

/**
 * Check if a URL is a valid video URL
 */
export function isValidVideoUrl(url: string): boolean {
  if (!url) return false;

  // Check for common video file extensions
  const videoExtensions = ['.mp4', '.webm', '.ogg', '.mov', '.avi', '.mkv', '.flv'];
  const hasVideoExtension = videoExtensions.some(ext =>
    url.toLowerCase().includes(ext)
  );

  // Check for common video MIME types in URL
  const videoMimeTypes = ['video/', 'application/octet-stream'];
  const hasVideoMimeType = videoMimeTypes.some(mime =>
    url.toLowerCase().includes(mime)
  );

  // Check for common video hosting domains
  const videoDomains: string[] = [
    ...WHITELISTED_VIDEO_DOMAINS,
    'youtube.com',
    'youtu.be',
    'vimeo.com',
    'dailymotion.com'
  ];

  // Add the configured PDS domain to the allowed list if it's not already covered
  if (DEFAULT_PDS) {
    try {
      const pdsHostname = new URL(DEFAULT_PDS).hostname;
      if (!videoDomains.includes(pdsHostname)) {
        videoDomains.push(pdsHostname);
      }
    } catch (e) {
      // Ignore invalid PDS URLs
    }
  }

  const hasVideoDomain = videoDomains.some(domain =>
    url.toLowerCase().includes(domain)
  );

  return hasVideoExtension || hasVideoMimeType || hasVideoDomain;
}

/**
 * Format video duration from seconds to MM:SS format
 */
export function formatVideoDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return '0:00';

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);
  return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
}

/**
 * Extract all videos from a Bluesky post
 */
export function extractVideosFromPost(postData: any): BlueskyVideo[] {
  const videos: BlueskyVideo[] = [];

  if (!postData) return videos;

  // Videos from embed with recordWithMedia
  if (postData.embed?.media?.$type?.includes('video')) {
    videos.push(postData.embed.media);
  }

  // Direct videos
  if (postData.video) {
    videos.push(postData.video);
  }

  // Check other possible locations
  if (postData.embed?.$type?.includes('video')) {
    videos.push(postData.embed);
  }

  // Check if embed is directly a video
  if (postData.embed?.$type === 'app.bsky.embed.video') {
    videos.push(postData.embed);
  }

  // Check for video in embed with different structures
  if (postData.embed?.video) {
    videos.push(postData.embed.video);
  }

  // Check for video in embed with different structure
  if (postData.embed?.media?.video) {
    videos.push(postData.embed.media.video);
  }

  // Check for video in record
  if (postData.record?.video) {
    videos.push(postData.record.video);
  }

  // Check for video in record with media
  if (postData.record?.media?.video) {
    videos.push(postData.record.media.video);
  }

  // Check for video in embed with recordWithMedia
  if (postData.embed?.recordWithMedia?.media?.$type?.includes('video')) {
    videos.push(postData.embed.recordWithMedia.media);
  }

  // Check for video in embed with recordWithMedia and different structure
  if (postData.embed?.recordWithMedia?.media?.video) {
    videos.push(postData.embed.recordWithMedia.media.video);
  }

  return videos;
}

/**
 * Process video for playback - returns processed video object with validated URLs
 */
export function processVideoForPlayback(video: BlueskyVideo): {
  videoUrl: string | null;
  thumbnailUrl: string | null;
  isValid: boolean;
  error?: string;
} {
  const videoUrl = extractVideoUrl(video);
  const thumbnailUrl = extractThumbnailUrl(video);

  if (!videoUrl) {
    return {
      videoUrl: null,
      thumbnailUrl,
      isValid: false,
      error: 'Video URL not found'
    };
  }

  if (!isValidVideoUrl(videoUrl)) {
    return {
      videoUrl,
      thumbnailUrl,
      isValid: false,
      error: 'Invalid video URL format'
    };
  }

  return {
    videoUrl,
    thumbnailUrl,
    isValid: true
  };
}
