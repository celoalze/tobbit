import React, { useEffect, useRef, useState } from 'react';
import {
    View,
    StyleSheet,
    Modal,
    TouchableOpacity,
    Dimensions,
    FlatList,
    StatusBar,
    Pressable,
    Platform,
    useWindowDimensions
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLightbox, LightboxMediaItem } from './LightboxContext';
import { Icon } from '@/design/components/icons';
import { ZoomableImage } from './components/ZoomableImage';
import { AppText } from '@/design/components';
import { useTheme } from '@/design/theme';
import UniversalVideoPlayer from '@/core/utils/VideoPlayer';
import { useTranslation } from 'react-i18next';

const { width: SCREEN_WIDTH_OLD, height: SCREEN_HEIGHT_OLD } = Dimensions.get('window'); // Renamed to avoid conflict

export const LightboxOverlay = () => {
    const { isVisible, media, currentIndex, closeLightbox } = useLightbox();
    const theme = useTheme();
    const { t } = useTranslation();
    const flatListRef = useRef<FlatList>(null);
    const [activeIndex, setActiveIndex] = useState(currentIndex);
    const { width, height } = useWindowDimensions();
    const insets = useSafeAreaInsets();

    // Sync active index with global state when opening
    useEffect(() => {
        if (isVisible) {
            setActiveIndex(currentIndex);
        }
    }, [isVisible, currentIndex]);

    // Handle initial scroll with a small delay to ensure layout is ready
    useEffect(() => {
        if (isVisible && flatListRef.current) {
            // setTimeout ensures FlatList has laid out
            setTimeout(() => {
                flatListRef.current?.scrollToIndex({ index: currentIndex, animated: false });
            }, 50);
        }
    }, [isVisible]);

    const getItemLayout = (_: any, index: number) => ({
        length: width,
        offset: width * index,
        index,
    });

    const onScroll = (event: any) => {
        const slideSize = event.nativeEvent.layoutMeasurement.width;
        if (slideSize === 0) return;
        const index = event.nativeEvent.contentOffset.x / slideSize;
        const roundIndex = Math.round(index);
        if (roundIndex !== activeIndex) {
            setActiveIndex(roundIndex);
        }
    };

    if (!isVisible) return null;



    return (
        <Modal
            visible={isVisible}
            transparent={true}
            onRequestClose={closeLightbox}
            animationType="fade"
            statusBarTranslucent
        >
            <View style={styles.container}>
                {/* Background - using absolute fill black with opacity or Blur */}
                <View style={[StyleSheet.absoluteFill, { backgroundColor: 'black' }]} />

                {/* Content Carousel */}
                <FlatList
                    ref={flatListRef}
                    data={media}
                    renderItem={({ item }) => (
                        <View style={{ width, height, justifyContent: 'center', alignItems: 'center', backgroundColor: 'transparent' }}>
                            {item.type === 'video' ? (
                                <View style={{ width: '100%', height: '100%' }}>
                                    <UniversalVideoPlayer
                                        videoUrl={item.uri}
                                        isActive={true}
                                        showControlsOverlay={true}
                                    />
                                </View>
                            ) : (
                                <ZoomableImage
                                    uri={item.uri}
                                    width={width}
                                    height={height}
                                    onZoomChange={(isZoomed) => {
                                        flatListRef.current?.setNativeProps({ scrollEnabled: !isZoomed });
                                    }}
                                />
                            )}
                        </View>
                    )}
                    keyExtractor={(_, index) => index.toString()}
                    horizontal
                    pagingEnabled
                    showsHorizontalScrollIndicator={false}
                    getItemLayout={getItemLayout}
                    onScroll={onScroll}
                    scrollEventThrottle={16}
                    windowSize={3}
                    ListEmptyComponent={
                        <View style={{ width, height, justifyContent: 'center', alignItems: 'center' }}>
                            <AppText style={{ color: 'white' }}>{t('media.noImageAvailable')}</AppText>
                        </View>
                    }
                />

                {/* Overlay Controls (Header) */}
                <View style={[styles.headerContainer, { paddingTop: insets.top }]} pointerEvents="box-none">
                    <TouchableOpacity
                        onPress={closeLightbox}
                        style={styles.closeButton}
                        hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
                    >
                        <Icon name="dismiss-filled" size={24} color="#FFFFFF" />
                    </TouchableOpacity>

                    {/* Placeholder for right side actions (download, share) */}
                    <View style={{ width: 40 }} pointerEvents="none" />
                </View>

                {/* Navigation Arrows (Web mainly, or large screens) */}
                {Platform.OS === 'web' && media.length > 1 && (
                    <>
                        <TouchableOpacity
                            style={[styles.navButton, { left: 20 }]}
                            onPress={() => {
                                if (activeIndex > 0) {
                                    flatListRef.current?.scrollToIndex({ index: activeIndex - 1 });
                                }
                            }}
                            disabled={activeIndex === 0}
                        >
                            <Icon name="arrow-left" size={24} color={activeIndex === 0 ? "rgba(255,255,255,0.3)" : "white"} />
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={[styles.navButton, { right: 20 }]}
                            onPress={() => {
                                if (activeIndex < media.length - 1) {
                                    flatListRef.current?.scrollToIndex({ index: activeIndex + 1 });
                                }
                            }}
                            disabled={activeIndex === media.length - 1}
                        >
                            <Icon name="arrow-right" size={24} color={activeIndex === media.length - 1 ? "rgba(255,255,255,0.3)" : "white"} />
                        </TouchableOpacity>
                    </>
                )}

                {/* Pagination Dots (Bottom Center) */}
                {media.length > 1 && (
                    <View style={styles.paginationContainer}>
                        {media.map((_, index) => (
                            <View
                                key={index}
                                style={[
                                    styles.paginationDot,
                                    activeIndex === index ? styles.paginationDotActive : styles.paginationDotInactive
                                ]}
                            />
                        ))}
                    </View>
                )}
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: 'black',
    },
    headerContainer: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        paddingHorizontal: 16,
        zIndex: 10,
    },
    closeButton: {
        backgroundColor: 'rgba(0,0,0,0.3)',
        width: 40,
        height: 40,
        borderRadius: 20, // Circular
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 10,
        marginLeft: 4, // Align with nav buttons (16px padding + 4px margin = 20px)
    },

    navButton: {
        position: 'absolute',
        top: '50%',
        marginTop: -30,
        width: 60,
        height: 60,
        borderRadius: 30,
        backgroundColor: 'rgba(0,0,0,0.3)',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 5,
    },
    paginationContainer: {
        position: 'absolute',
        bottom: 30, // Adjust based on requirement
        left: 0,
        right: 0,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 8,
        zIndex: 10,
    },
    paginationDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    paginationDotActive: {
        backgroundColor: '#FFFFFF',
        width: 10,
        height: 10, // Slightly larger
    },
    paginationDotInactive: {
        backgroundColor: 'rgba(255, 255, 255, 0.4)',
    },
});
