import React, { useState, useEffect, useRef, useMemo } from 'react';
import { View, Pressable, Platform, ActivityIndicator, StyleSheet } from 'react-native';
import { AppBskyFeedDefs, AppBskyEmbedVideo, AppBskyEmbedRecordWithMedia } from '@atproto/api';
import { VideoView, useVideoPlayer } from 'expo-video';
import { useAppTheme } from '@/core/hooks/useAppTheme';
import { Icon } from '@/design/components/icons';
import { AppText } from '@/design/components/typography/AppText';

import type { ContentType } from 'expo-video';

/**
 * UniversalVideoPlayer
 * ----------------------------------------------------
 * A theme-aware, cross-platform video component that unifies playback
 * across the app. It handles HLS (Web), native playback, autoplay,
 * and standard interaction controls.
 */
export interface UniversalVideoPlayerProps {
  post?: AppBskyFeedDefs.PostView;
  videoUrl?: string; // Direct URL override
  paused?: boolean;
  isActive?: boolean;
  showControlsOverlay?: boolean; // Determines if native controls or custom minimal overlay is shown
  onProgressUpdate?: (progress: number, duration: number, position: number) => void;
  children?: React.ReactNode;
}

export function UniversalVideoPlayer({
  post,
  videoUrl: directVideoUrl,
  paused,
  isActive = true,
  showControlsOverlay = true,
  children,
  onProgressUpdate,
}: UniversalVideoPlayerProps) {
  const { theme } = useAppTheme();

  // 1. Resolve Video Source
  const embed = useMemo(() => {
    if (!post?.embed) return undefined;
    if (AppBskyEmbedRecordWithMedia.isView(post.embed)) {
      if (AppBskyEmbedVideo.isView(post.embed.media)) {
        return post.embed.media;
      }
    }
    if (AppBskyEmbedVideo.isView(post.embed)) {
      return post.embed;
    }
    return undefined;
  }, [post?.embed]);

  const {
    preferredUrl,
    contentType,
    isLoading: isLoadingUrl,
  } = useMemo(() => {
    if (directVideoUrl) {
      return {
        preferredUrl: directVideoUrl,
        contentType: 'auto' as ContentType,
        isLoading: false
      };
    }
    if (embed?.playlist) {
      return {
        preferredUrl: embed.playlist,
        contentType: 'hls' as ContentType,
        isLoading: false
      };
    }
    return {
      preferredUrl: undefined,
      contentType: 'auto' as ContentType,
      isLoading: false
    };
  }, [directVideoUrl, embed]);

  // 2. Playback State Management
  const [userPaused, setUserPaused] = useState(false);
  const [isMuted, setIsMuted] = useState(false); // Default to unmuted (or muted if autoplay requires it)
  const [playerError, setPlayerError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Effective paused state
  const effectivePaused = paused || !isActive || userPaused;

  const togglePause = () => setUserPaused(prev => !prev);
  const toggleMute = () => setIsMuted(prev => !prev);

  // 3. Web HLS Logic
  const htmlVideoRef = useRef<HTMLVideoElement | null>(null);
  const hlsInstanceRef = useRef<any>(null);
  const currentHlsUrlRef = useRef<string | null>(null);

  const shouldUseWebHls = useMemo(() =>
    Platform.OS === 'web' &&
    (contentType === 'hls' || preferredUrl?.includes('.m3u8')),
    [contentType, preferredUrl]
  );

  // 4. Native / Non-HLS Player Setup
  // Pass URL only if NOT using web HLS to avoid conflicts/errors
  const videoPlayerSource = useMemo(() => (
    shouldUseWebHls ? '' : (preferredUrl || '')
  ), [shouldUseWebHls, preferredUrl]);

  const videoPlayer = useVideoPlayer(videoPlayerSource);

  // 5. Sync State with Player (Native)
  useEffect(() => {
    if (!videoPlayer || shouldUseWebHls) return;

    if (effectivePaused) {
      videoPlayer.pause();
    } else {
      videoPlayer.play();
    }
  }, [effectivePaused, videoPlayer, shouldUseWebHls]);

  useEffect(() => {
    if (!videoPlayer || shouldUseWebHls) return;
    videoPlayer.muted = isMuted;
  }, [isMuted, videoPlayer, shouldUseWebHls]);

  // 6. Web HLS Effect
  useEffect(() => {
    if (Platform.OS === 'web' && shouldUseWebHls && preferredUrl) {
      const video = htmlVideoRef.current;
      if (!video) return;

      if (hlsInstanceRef.current &&
        hlsInstanceRef.current.media === video &&
        currentHlsUrlRef.current === preferredUrl) {
        return;
      }

      const setupHls = async () => {
        setIsLoading(true);
        try {
          const Hls = (await import('hls.js')).default;
          if (!Hls || !Hls.isSupported()) {
            // Fallback for Safari/Native HLS support
            if (video.canPlayType('application/vnd.apple.mpegurl')) {
              video.src = preferredUrl;
            }
            return;
          }

          if (hlsInstanceRef.current) hlsInstanceRef.current.destroy();

          const hls = new Hls({ maxBufferLength: 30 });
          hlsInstanceRef.current = hls;
          currentHlsUrlRef.current = preferredUrl;

          hls.loadSource(preferredUrl);
          hls.attachMedia(video);

          hls.on(Hls.Events.MANIFEST_PARSED, async () => {
            video.muted = isMuted;
            setIsLoading(false);
            if (!effectivePaused) {
              video.play().catch(() => video.muted = true); // Autoplay fallback
            }
          });

          hls.on(Hls.Events.ERROR, (_: any, data: any) => {
            if (data.fatal) setPlayerError('Playback Error');
          });

        } catch (e) {
          console.error("HLS Setup Error", e);
          setPlayerError("Failed to load video");
        }
      };

      setupHls();

      return () => {
        if (hlsInstanceRef.current) hlsInstanceRef.current.destroy();
      };
    }
  }, [preferredUrl, shouldUseWebHls]); // Re-run if URL changes

  // Web Player State Sync (Pause/Mute)
  useEffect(() => {
    if (Platform.OS === 'web' && htmlVideoRef.current) {
      const v = htmlVideoRef.current;
      v.muted = isMuted;
      if (effectivePaused) v.pause();
      else v.play().catch(() => { });
    }
  }, [effectivePaused, isMuted]);


  // 7. Progress Tracking
  useEffect(() => {
    if (!onProgressUpdate) return;
    if (effectivePaused || !isActive) return;

    const interval = setInterval(() => {
      if (shouldUseWebHls && htmlVideoRef.current) {
        const v = htmlVideoRef.current;
        if (!v.duration || !Number.isFinite(v.duration)) return;
        onProgressUpdate(v.currentTime / v.duration, v.duration * 1000, v.currentTime * 1000);
      } else if (videoPlayer) {
        try {
          if (!videoPlayer.duration || !Number.isFinite(videoPlayer.duration)) return;
          onProgressUpdate(
            videoPlayer.currentTime / videoPlayer.duration,
            videoPlayer.duration * 1000,
            videoPlayer.currentTime * 1000
          );
        } catch (e) { }
      }
    }, 500);

    return () => clearInterval(interval);
  }, [onProgressUpdate, shouldUseWebHls, videoPlayer, effectivePaused, isActive]);

  // Loading State helper (native)
  const isBuffering = !shouldUseWebHls && isLoadingUrl; // Simplified

  // Render Content
  let content: React.ReactNode = null;

  if (playerError) {
    content = (
      <View style={{ ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center', zIndex: 5 }}>
        <Icon name="alert-circle" size="xl" color={theme.colors.error} />
        <AppText style={{ color: 'white', marginTop: 8 }}>{playerError}</AppText>
      </View>
    );
  } else if (Platform.OS === 'web' && shouldUseWebHls) {
    content = (
      <video
        ref={htmlVideoRef}
        style={{ width: '100%', height: '100%', objectFit: 'contain' } as any}
        playsInline
        muted={isMuted}
      />
    );
  } else {
    content = (
      <VideoView
        player={videoPlayer}
        style={{ width: '100%', height: '100%' }}
        contentFit="contain"
        nativeControls={false}
      />
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000', overflow: 'hidden' }}>
      <Pressable onPress={togglePause} style={{ flex: 1, width: '100%', height: '100%' }}>
        {content}

        {/* Loading Indicator */}
        {(isLoadingUrl || (isLoading && shouldUseWebHls)) && (
          <View style={{ ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center', zIndex: 5 }}>
            <ActivityIndicator size="large" color={theme.colors.primary} />
          </View>
        )}

        {/* Center Play/Pause Indicator */}
        {userPaused && !playerError && (
          <View style={{ ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center', zIndex: 5 }}>
            <Icon name="play" size="xl" color="rgba(255,255,255,0.8)" />
          </View>
        )}

        {/* Audio Control */}
        <Pressable
          onPress={(e) => {
            e.stopPropagation();
            toggleMute();
          }}
          style={{ position: 'absolute', bottom: 12, right: 12, zIndex: 10 }}
          hitSlop={20}
        >
          <View style={{
            backgroundColor: 'rgba(0,0,0,0.6)',
            borderRadius: 20,
            padding: 8,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            <Icon
              name={isMuted ? "volume-off" : "volume-high"}
              size="sm"
              color="white"
            />
          </View>
        </Pressable>
      </Pressable>

      {children ? <View style={{ ...StyleSheet.absoluteFillObject }} pointerEvents="box-none">{children}</View> : null}
    </View>
  );
}
export default UniversalVideoPlayer;
