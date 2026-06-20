import { AppBskyFeedDefs, RichText } from '@atproto/api';
import React, { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  View,
  Modal,
  useWindowDimensions,
  Platform,
  Alert,
  TouchableOpacity,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/design/theme';
import { IconButton } from '@/design/components/buttons';
import { Avatar } from '@/design/components/icons';
import { TouchableRipple } from '@/design/components/buttons';

import { useSession } from '@/core/state/session';
import type { AppTheme } from '@/design/theme/types';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import UniversalVideoPlayer from '@/core/utils/VideoPlayer';
import * as VideoThumbnails from 'expo-video-thumbnails';
import {
  MAX_IMAGE_SIZE_BYTES,
  MAX_VIDEO_SIZE_BYTES,
  MAX_VIDEO_DURATION_MS,
  MAX_POST_IMAGES,
  MAX_POST_VIDEOS,
  SUPPORTED_IMAGE_MIME_TYPES,
  SUPPORTED_VIDEO_MIME_TYPES,
} from '@/core/config';

import { Stack } from '@/design/components/lists';
import { Row } from '@/design/components/lists';
import { AppText } from '@/design/components/typography/AppText';
import { Button, TextField, EmojiPickerPopover } from '@/design/components';
import { Icon } from '@/design/components/icons';
import { spacing } from '@/design/tokens/spacing';
import { fontSize } from '@/design/tokens/typography';
import { queryClient } from '@/core/state/queryClient';
import { upsertProfileCache } from '@/core/state/profileCache';
import { uploadBlobWithProgress } from '@/core/api/uploadBlobWithProgress';
import { Draft, fetchDrafts, createDraft, updateDraft, deleteDraft, DraftImage, DraftVideo } from '../services/drafts';

interface ComposerProps {
  visible: boolean;
  onClose: () => void;
  replyTo?: AppBskyFeedDefs.FeedViewPost;
  quote?: AppBskyFeedDefs.FeedViewPost;
  onPost: () => void;
}

const MAX_CHARACTERS = 300;
const MAX_IMAGES = MAX_POST_IMAGES;

type MediaStatus = 'idle' | 'uploading' | 'error' | 'done';

type ImageItem = {
  id: string;
  uri: string;
  mimeType: string;
  status: MediaStatus;
  progress: number;
  width?: number;
  height?: number;
};

type VideoItem = {
  id: string;
  uri: string;
  mimeType: string;
  thumbnail?: string;
  status: MediaStatus;
  progress: number;
};

const Composer = ({ visible, onClose, replyTo, quote, onPost }: ComposerProps) => {
  const { t } = useTranslation();
  const theme = useTheme();
  const { agent, session } = useSession();
  const [text, setText] = useState('');
  const [emojiPickerVisible, setEmojiPickerVisible] = useState(false);

  // Selected media
  const [images, setImages] = useState<ImageItem[]>([]);
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [draftsVisible, setDraftsVisible] = useState(false);
  const [currentDraftId, setCurrentDraftId] = useState<string | null>(null);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [isLoadingDrafts, setIsLoadingDrafts] = useState(false);

  const isSupportedImageType = (mimeType?: string | null) =>
    !!mimeType && SUPPORTED_IMAGE_MIME_TYPES.includes(mimeType as (typeof SUPPORTED_IMAGE_MIME_TYPES)[number]);

  const isSupportedVideoType = (mimeType?: string | null) =>
    !!mimeType && SUPPORTED_VIDEO_MIME_TYPES.includes(mimeType as (typeof SUPPORTED_VIDEO_MIME_TYPES)[number]);

  const resolveVideoDurationMs = async (asset: ImagePicker.ImagePickerAsset): Promise<number | undefined> => {
    if (typeof asset.duration === 'number' && Number.isFinite(asset.duration) && asset.duration > 0) {
      return asset.duration;
    }

    if (Platform.OS !== 'web') return undefined;

    return await new Promise<number | undefined>((resolve) => {
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.onloadedmetadata = () => {
        resolve(Number.isFinite(video.duration) ? video.duration * 1000 : undefined);
      };
      video.onerror = () => resolve(undefined);
      video.src = asset.uri;
    });
  };

  // Opens the native/gallery picker and stores the selected media
  const pickMedia = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (perm.status !== 'granted') return;
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.All,
        quality: 1,
        allowsMultipleSelection: true,
        selectionLimit: MAX_IMAGES,
      });
      if (!result.canceled && result.assets?.length) {
        for (const asset of result.assets) {
          const fileSize = asset.fileSize ?? 0;
          if (asset.mimeType?.startsWith('video')) {
            // Validate video format
            if (!isSupportedVideoType(asset.mimeType)) {
              Alert.alert(t('video.videoNotSupported'));
              continue;
            }
            // Validate video size
            if (fileSize && fileSize > MAX_VIDEO_SIZE_BYTES) {
              Alert.alert(t('video.videoTooLarge'));
              continue;
            }
            const durationMs = await resolveVideoDurationMs(asset);
            if (durationMs && durationMs > MAX_VIDEO_DURATION_MS) {
              Alert.alert(t('video.videoTooLong'));
              continue;
            }

            let thumbnail: string | undefined;
            try {
              const { uri: thumb } = await VideoThumbnails.getThumbnailAsync(asset.uri, { time: 0 });
              thumbnail = thumb;
            } catch (e) {
              console.warn('Failed to generate video thumbnail', e);
            }

            setImages([]);
            setVideos([{
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
              uri: asset.uri,
              mimeType: asset.mimeType!,
              thumbnail,
              status: 'idle',
              progress: 0,
            }]);
            break;
          } else {
            if (!isSupportedImageType(asset.mimeType)) {
              Alert.alert(t('media.imageNotSupported'));
              continue;
            }
            // Validate image size
            if (fileSize && fileSize > MAX_IMAGE_SIZE_BYTES) {
              Alert.alert(t('media.imageTooLarge'));
              continue;
            }
            setVideos([]);
            setImages(prev => {
              if (prev.length >= MAX_IMAGES) return prev;
              return [
                ...prev,
                {
                  id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                  uri: asset.uri,
                  mimeType: asset.mimeType ?? 'image/jpeg',
                  status: 'idle',
                  progress: 0,
                  width: asset.width,
                  height: asset.height,
                },
              ];
            });
          }
        }
      }
    } catch (err) {
      console.warn('Image picker error', err);
    }
  };

  const removeImage = (index: number) => {
    setImages(prev => prev.filter((_, i) => i !== index));
  };

  const removeVideo = (index: number) => {
    setVideos(prev => prev.filter((_, i) => i !== index));
  };

  // Fetch logged-in user profile to display avatar
  const { data: myProfile } = useQuery({
    queryKey: ['my-profile', session?.handle],
    queryFn: async () => {
      if (!agent || !session?.handle) return null;
      const { data } = await agent.getProfile({ actor: session.handle });
      if (data) {
        upsertProfileCache(data);
      }
      return data;
    },
    enabled: !!agent && !!session?.handle,
    placeholderData: (prev) => prev ?? (session?.handle ? queryClient.getQueryData(['profile', session.handle]) as any : undefined),
  });
  const [isPosting, setIsPosting] = useState(false);
  const { width } = useWindowDimensions();
  const isDesktop = width > 1024;
  const mediaPreviewSize = isDesktop ? 96 : 72;
  const fontScaleMultiplier = theme.fontScaleMultiplier ?? 1;
  const composerFontSize = Math.round(fontSize.mdPlus * fontScaleMultiplier);

  const remaining = MAX_CHARACTERS - text.length;
  const hasDraftContent = text.trim().length > 0 || images.length > 0 || videos.length > 0;
  const isUploadingMedia =
    images.some(img => img.status === 'uploading') ||
    videos.some(vid => vid.status === 'uploading');

  useEffect(() => {
    if (!visible) return;
    let active = true;
    (async () => {
      if (!agent) {
        if (active) {
          setDrafts([]);
          setIsLoadingDrafts(false);
        }
        return;
      }
      setIsLoadingDrafts(true);
      const stored = await fetchDrafts(agent);
      if (active) setDrafts(stored);
      if (active) setIsLoadingDrafts(false);
    })();
    return () => {
      active = false;
    };
  }, [visible, session?.did, agent]);

  useEffect(() => {
    if (!visible) {
      setDraftsVisible(false);
    }
  }, [visible]);

  const sortedDrafts = useMemo(() => {
    return [...drafts].sort((a, b) => {
      const aTime = new Date(a.updatedAt).getTime();
      const bTime = new Date(b.updatedAt).getTime();
      return bTime - aTime;
    });
  }, [drafts]);

  const handleSaveDraft = async () => {
    if (!hasDraftContent || isSavingDraft) {
      if (!hasDraftContent) {
        Alert.alert(t('composer.draftEmpty'));
      }
      return;
    }
    if (!agent) {
      Alert.alert(t('auth.loginRequiredTitle'), t('auth.loginRequiredAction'));
      return;
    }
    setIsSavingDraft(true);
    const now = new Date().toISOString();
    const nextDraft: Draft = {
      id: currentDraftId || '',
      text,
      images: images.map(img => ({ uri: img.uri, mimeType: img.mimeType })),
      videos: videos.map(vid => ({ uri: vid.uri, mimeType: vid.mimeType, thumbnail: vid.thumbnail })),
      createdAt: currentDraftId
        ? drafts.find(d => d.id === currentDraftId)?.createdAt ?? now
        : now,
      updatedAt: now,
    };
    let success = false;
    if (currentDraftId) {
      success = await updateDraft(agent, currentDraftId, nextDraft);
    } else {
      const createdId = await createDraft(agent, nextDraft);
      if (createdId) {
        setCurrentDraftId(createdId);
        success = true;
      }
    }
    const refreshed = await fetchDrafts(agent);
    setDrafts(refreshed);
    setIsSavingDraft(false);
    if (success) {
      Alert.alert(t('composer.draftSaved'));
    } else {
      Alert.alert(t('errors.tryAgain'));
    }
  };

  const handleLoadDraft = (draft: Draft) => {
    setText(draft.text ?? '');
    setImages((draft.images ?? []).map((img: DraftImage) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      uri: img.uri,
      mimeType: img.mimeType,
      status: 'idle',
      progress: 0,
    })));
    setVideos((draft.videos ?? []).map((vid: DraftVideo) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      uri: vid.uri,
      mimeType: vid.mimeType,
      thumbnail: vid.thumbnail,
      status: 'idle',
      progress: 0,
    })));
    setCurrentDraftId(draft.id);
    setDraftsVisible(false);
  };

  const handleDeleteDraft = async (draftId: string) => {
    if (!agent) {
      Alert.alert(t('auth.loginRequiredTitle'), t('auth.loginRequiredAction'));
      return;
    }
    await deleteDraft(agent, draftId);
    const nextDrafts = await fetchDrafts(agent);
    setDrafts(nextDrafts);
    if (currentDraftId === draftId) {
      setCurrentDraftId(null);
    }
  };

  const handlePost = async () => {
    if (!agent || isPosting || text.trim().length === 0) return;
    setIsPosting(true);
    try {
      const richText = new RichText({ text });
      await richText.detectFacets(agent);

      const post: {
        text: string;
        facets?: any[];
        reply?: any;
        embed?: any;
        createdAt: string;
      } = {
        text: richText.text,
        facets: richText.facets,
        createdAt: new Date().toISOString(),
      };

      if (replyTo) {
        const parent = {
          uri: replyTo.post.uri,
          cid: replyTo.post.cid,
        };
        post.reply = {
          root: replyTo.post.uri,
          parent,
        };
      }

      // Attach selected media with upload progress
      if (videos.length) {
        // Only first video supported for now
        const vid = videos[0];
        setVideos(prev => prev.map(v => v.id === vid.id ? { ...v, status: 'uploading', progress: 0 } : v));
        const upload = await uploadBlobWithProgress({
          agent,
          input: vid.uri,
          encoding: vid.mimeType,
          onProgress: (progress) => {
            setVideos(prev => prev.map(v => v.id === vid.id ? { ...v, progress } : v));
          },
        });
        setVideos(prev => prev.map(v => v.id === vid.id ? { ...v, status: 'done', progress: 1 } : v));
        post.embed = {
          $type: 'app.bsky.embed.video',
          video: upload.data.blob,
          alt: '',
        };
      } else if (images.length) {
        const uploads = [];
        for (const img of images) {
          setImages(prev => prev.map(i => i.id === img.id ? { ...i, status: 'uploading', progress: 0 } : i));
          const upload = await uploadBlobWithProgress({
            agent,
            input: img.uri,
            encoding: img.mimeType,
            onProgress: (progress) => {
              setImages(prev => prev.map(i => i.id === img.id ? { ...i, progress } : i));
            },
          });
          setImages(prev => prev.map(i => i.id === img.id ? { ...i, status: 'done', progress: 1 } : i));
          uploads.push({
            image: upload.data.blob,
            alt: '',
            aspectRatio: img.width && img.height ? { width: img.width, height: img.height } : undefined,
          });
        }
        if (images.length > 4) {
          post.embed = {
            $type: 'app.bsky.embed.gallery',
            items: uploads.map(item => ({
              $type: 'app.bsky.embed.gallery#image',
              image: item.image,
              alt: item.alt,
              aspectRatio: item.aspectRatio || { width: 1, height: 1 }
            }))
          };
        } else {
          post.embed = { $type: 'app.bsky.embed.images', images: uploads };
        }
      }

      if (quote) {
        post.embed = {
          $type: 'app.bsky.embed.record',
          record: {
            uri: quote.post.uri,
            cid: quote.post.cid,
          },
        };
      }

      await agent.post(post);
      if (currentDraftId && agent) {
        await deleteDraft(agent, currentDraftId);
        const nextDrafts = await fetchDrafts(agent);
        setDrafts(nextDrafts);
        setCurrentDraftId(null);
      }
      // Ensure feeds (including inbox/following) reflect the new post order.
      queryClient.invalidateQueries({ queryKey: ['feed'] });
      setText('');
      setImages([]);
      setVideos([]);
      onPost();
      onClose();
    } catch (error) {
      console.error('Failed to post:', error);
      setImages(prev => prev.map(i => i.status === 'uploading' ? { ...i, status: 'error' } : i));
      setVideos(prev => prev.map(v => v.status === 'uploading' ? { ...v, status: 'error' } : v));
    } finally {
      setIsPosting(false);
    }
  };

  const header = (
    <Row align="center" justify="space-between" style={{ paddingVertical: spacing.sm, paddingHorizontal: spacing.md, borderBottomWidth: 1, borderBottomColor: theme.colors.outline }}>
      <Row align="center" gap="sm">
      <IconButton
        icon="dismiss"
        size={24}
        onPress={onClose}
      />
        <AppText variant="h3">{t('composer.newPost')}</AppText>
      </Row>
      <Button
        variant="ghost"
        size="sm"
        label={t('composer.drafts')}
        onPress={() => setDraftsVisible(true)}
      />
    </Row>
  );

  const content = (
    <Stack style={{ flex: 1, padding: spacing.md }} gap="md">
      <Row align="flex-start" gap="md">
        <Avatar
          size={40}
          uri={myProfile?.avatar}
          fallbackIcon="account"
        />
        <TextField
          placeholder={t('composer.placeholder')}
          placeholderTextColor={theme.colors.textSecondary}
          multiline
          value={text}
          onChangeText={setText}
          maxLength={MAX_CHARACTERS}
          autoFocus
          variant="filled"
          containerStyle={{ flex: 1 }}
          fieldStyle={{
            backgroundColor: 'transparent',
            borderWidth: 0,
            paddingHorizontal: 0,
            paddingVertical: 0,
            minHeight: 120,
          }}
          inputStyle={{
            flex: 1,
            fontSize: composerFontSize,
            lineHeight: Math.round(composerFontSize * 1.4),
            color: theme.colors.textPrimary,
            textAlignVertical: 'top',
            outlineStyle: 'none',
          } as any}
        />
      </Row>

      {/* Image Previews */}
      {images.length > 0 && (
        <Row style={{ flexWrap: 'wrap' }} gap="sm">
          {images.slice(0, MAX_POST_IMAGES).map((img, idx) => (
            <View key={img.id} style={{ position: 'relative', width: mediaPreviewSize, height: mediaPreviewSize }}>
              <Image source={{ uri: img.uri }} style={{ width: '100%', height: '100%', borderRadius: 8 }} />
              {img.status === 'uploading' && (
                <View style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  borderRadius: 8,
                  backgroundColor: theme.colors.scrim,
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingHorizontal: spacing.xs,
                }}>
                  <AppText variant="caption" color={theme.colors.onPrimary || '#fff'}>
                    {`${Math.round(img.progress * 100)}%`}
                  </AppText>
                </View>
              )}
              {img.status === 'error' && (
                <View style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  borderRadius: 8,
                  backgroundColor: theme.colors.error + 'AA',
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingHorizontal: spacing.xs,
                }}>
                  <AppText variant="caption" color={theme.colors.onError || '#fff'}>
                    {t('errors.tryAgain')}
                  </AppText>
                </View>
              )}
              <TouchableOpacity
                style={{ position: 'absolute', top: -8, right: -8, backgroundColor: theme.colors.surface, borderRadius: 12 }}
                onPress={() => removeImage(idx)}
              >
                <Icon name="dismiss" size="xs" color={theme.colors.textPrimary} />
              </TouchableOpacity>
            </View>
          ))}
        </Row>
      )}

      {/* Video Previews */}
      {videos.length > 0 && (
        <Row style={{ flexWrap: 'wrap' }} gap="sm">
          {videos.slice(0, MAX_POST_VIDEOS).map((vid, idx) => (
            <View key={vid.id} style={{ position: 'relative', width: mediaPreviewSize, height: mediaPreviewSize }}>
              {vid.thumbnail ? (
                <>
                  <Image source={{ uri: vid.thumbnail }} style={{ width: '100%', height: '100%', borderRadius: 8 }} />
                  <View style={{ position: 'absolute', top: '50%', left: '50%', transform: [{ translateX: -12 }, { translateY: -12 }] }}>
                    <Icon name="video" size="md" color={theme.colors.textSecondary} />
                  </View>
                </>
              ) : (
                <View style={{ width: '100%', height: '100%', borderRadius: 8, overflow: 'hidden' }}>
                  <UniversalVideoPlayer
                    videoUrl={vid.uri}
                    isActive
                    showControlsOverlay={false}
                  />
                </View>
              )}
              {vid.status === 'uploading' && (
                <View style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  borderRadius: 8,
                  backgroundColor: theme.colors.scrim,
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingHorizontal: spacing.xs,
                }}>
                  <AppText variant="caption" color={theme.colors.onPrimary || '#fff'}>
                    {`${Math.round(vid.progress * 100)}%`}
                  </AppText>
                </View>
              )}
              {vid.status === 'error' && (
                <View style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  borderRadius: 8,
                  backgroundColor: theme.colors.error + 'AA',
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingHorizontal: spacing.xs,
                }}>
                  <AppText variant="caption" color={theme.colors.onError || '#fff'}>
                    {t('errors.tryAgain')}
                  </AppText>
                </View>
              )}
              <TouchableOpacity
                style={{ position: 'absolute', top: -8, right: -8, backgroundColor: theme.colors.surface, borderRadius: 12 }}
                onPress={() => removeVideo(idx)}
              >
                <Icon name="dismiss" size="xs" color={theme.colors.textPrimary} />
              </TouchableOpacity>
            </View>
          ))}
        </Row>
      )}

      <Stack style={{ marginTop: 'auto' }} gap="sm">
        <Row align="center" gap="xs" style={{ paddingHorizontal: spacing.sm }}>
          <Icon name="earth" size="xs" color={theme.colors.textSecondary} />
          <AppText variant="caption" color={theme.colors.textSecondary}>{t('composer.anybody')}</AppText>
        </Row>

        <View style={{ height: 1, backgroundColor: theme.colors.outline, marginVertical: spacing.xs }} />

        <Row align="center" justify="space-between">
          <Row gap="xs">
            <IconButton icon="image" size={24} onPress={pickMedia} />
            <IconButton icon="camera" size={24} onPress={() => { }} />
            <EmojiPickerPopover
              visible={emojiPickerVisible}
              onDismiss={() => setEmojiPickerVisible(false)}
              onEmojiSelect={(emoji) => setText((prev) => prev + emoji)}
              anchor={
                <IconButton icon="emoji" size={24} onPress={() => setEmojiPickerVisible(true)} />
              }
            />
          </Row>

          <Row align="center" gap="md">
            <Button
              variant="ghost"
              size="sm"
              label={t('composer.saveDraft')}
              onPress={handleSaveDraft}
              disabled={!hasDraftContent || isSavingDraft}
            />
            {isUploadingMedia ? (
              <AppText color={theme.colors.textSecondary}>
                {t('common.loading')}
              </AppText>
            ) : (
              <AppText color={text.length > MAX_CHARACTERS ? theme.colors.error : theme.colors.textSecondary}>
                {remaining}
              </AppText>
            )}
            <Button
              variant="primary"
              size="md"
              label={t('composer.post')}
              onPress={handlePost}
              loading={isPosting}
              disabled={isPosting || isUploadingMedia || text.trim().length === 0 || text.length > MAX_CHARACTERS}
            />
          </Row>
        </Row>
      </Stack>
    </Stack>
  );

  // If on desktop, wrapping in a center modal style
  // If mobile, fullscreen
  return (
    <>
      <Modal
        visible={visible}
        animationType="slide"
        transparent={!isDesktop}
        onRequestClose={onClose}
      >
        <View style={{
          flex: 1,
          backgroundColor: isDesktop ? theme.colors.scrim : theme.colors.background,
          justifyContent: isDesktop ? 'center' : 'flex-start',
          alignItems: isDesktop ? 'center' : 'stretch'
        }}>
          <View style={{
            width: isDesktop ? 600 : '100%',
            height: isDesktop ? 'auto' : '100%',
            maxHeight: isDesktop ? '90%' : '100%',
            backgroundColor: theme.colors.background,
            borderRadius: isDesktop ? 8 : 0,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column'
          }}>
            {header}
            {content}
          </View>
        </View>
      </Modal>

      <Modal
        visible={draftsVisible}
        animationType="fade"
        transparent
        onRequestClose={() => setDraftsVisible(false)}
      >
        <View style={{
          flex: 1,
          backgroundColor: theme.colors.scrim,
          justifyContent: 'center',
          alignItems: 'center',
        }}>
          <View style={{
            width: isDesktop ? 600 : '92%',
            maxHeight: '80%',
            backgroundColor: theme.colors.background,
            borderRadius: 12,
            overflow: 'hidden',
          }}>
            <Row align="center" justify="space-between" style={{ paddingVertical: spacing.sm, paddingHorizontal: spacing.md, borderBottomWidth: 1, borderBottomColor: theme.colors.outline }}>
              <AppText variant="h3">{t('composer.drafts')}</AppText>
              <IconButton icon="dismiss" size={22} onPress={() => setDraftsVisible(false)} />
            </Row>

            <Stack style={{ padding: spacing.md }} gap="sm">
              {hasDraftContent && (
                <Button
                  variant="secondary"
                  size="sm"
                  label={t('composer.saveDraft')}
                  onPress={handleSaveDraft}
                  disabled={isSavingDraft}
                  fullWidth
                />
              )}

              {isLoadingDrafts ? (
                <AppText variant="captionMuted">{t('common.loading')}</AppText>
              ) : sortedDrafts.length === 0 ? (
                <AppText variant="captionMuted">{t('composer.noDrafts')}</AppText>
              ) : (
                <Stack gap="sm">
                  {sortedDrafts.map((draft) => (
                    <View
                      key={draft.id}
                      style={{
                        borderWidth: 1,
                        borderColor: theme.colors.outline,
                        borderRadius: 10,
                        padding: spacing.sm,
                      }}
                    >
                      <Stack gap="xs">
                        <AppText numberOfLines={2}>
                          {draft.text?.trim().length
                            ? draft.text
                            : t('composer.draftMediaOnly')}
                        </AppText>
                        <AppText variant="captionMuted">
                          {new Date(draft.updatedAt).toLocaleString()}
                        </AppText>
                        <Row align="center" justify="flex-end" gap="sm">
                          <Button
                            variant="ghost"
                            size="sm"
                            label={t('common.delete')}
                            onPress={() => handleDeleteDraft(draft.id)}
                          />
                          <Button
                            variant="secondary"
                            size="sm"
                            label={t('composer.loadDraft')}
                            onPress={() => handleLoadDraft(draft)}
                          />
                        </Row>
                      </Stack>
                    </View>
                  ))}
                </Stack>
              )}
            </Stack>
          </View>
        </View>
      </Modal>
    </>
  );
};

export default Composer;
