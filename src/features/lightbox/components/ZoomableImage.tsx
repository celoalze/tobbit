import React, { useRef, useState } from 'react';
import { StyleSheet, View, Dimensions, Platform } from 'react-native';
import { GestureDetector, Gesture, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withTiming,
    runOnJS,
    withSpring,
} from 'react-native-reanimated';
import { Image } from 'expo-image';
import { Icon } from '@/design/components/icons';
import { TouchableOpacity } from 'react-native';

interface ZoomableImageProps {
    uri: string;
    width: number;
    height: number;
    onZoomChange?: (isZoomed: boolean) => void;
}

export const ZoomableImage = ({ uri, width, height, onZoomChange }: ZoomableImageProps) => {
    const scale = useSharedValue(1);
    const savedScale = useSharedValue(1);
    const translateX = useSharedValue(0);
    const translateY = useSharedValue(0);
    const savedTranslateX = useSharedValue(0);
    const savedTranslateY = useSharedValue(0);
    const [isZoomed, setIsZoomed] = useState(false);

    const handleZoomChange = (zoomed: boolean) => {
        setIsZoomed(zoomed);
        if (onZoomChange) {
            onZoomChange(zoomed);
        }
    };

    const reset = () => {
        scale.value = withTiming(1);
        savedScale.value = 1;
        translateX.value = withTiming(0);
        translateY.value = withTiming(0);
        savedTranslateX.value = 0;
        savedTranslateY.value = 0;
        runOnJS(handleZoomChange)(false);
    };

    const pinch = Gesture.Pinch()
        .onUpdate((e) => {
            scale.value = savedScale.value * e.scale;
        })
        .onEnd(() => {
            if (scale.value < 1) {
                scale.value = withTiming(1);
                savedScale.value = 1;
                runOnJS(handleZoomChange)(false);
            } else {
                savedScale.value = scale.value;
                runOnJS(handleZoomChange)(true);
            }
        });

    const pan = Gesture.Pan()
        .minPointers(1)
        .averageTouches(true)
        .onUpdate((e) => {
            if (scale.value > 1) {
                translateX.value = savedTranslateX.value + e.translationX;
                translateY.value = savedTranslateY.value + e.translationY;
            }
        })
        .onEnd(() => {
            if (scale.value > 1) {
                savedTranslateX.value = translateX.value;
                savedTranslateY.value = translateY.value;
            }
        });

    const doubleTap = Gesture.Tap()
        .numberOfTaps(2)
        .onEnd(() => {
            if (scale.value !== 1) {
                runOnJS(reset)();
            } else {
                scale.value = withTiming(2);
                savedScale.value = 2;
                runOnJS(handleZoomChange)(true);
            }
        });

    const composed = Gesture.Simultaneous(pinch, pan, doubleTap);

    const animatedStyle = useAnimatedStyle(() => ({
        transform: [
            { translateX: translateX.value },
            { translateY: translateY.value },
            { scale: scale.value },
        ],
    }));

    const handleZoomIn = () => {
        const newScale = Math.min(scale.value * 1.5, 4); // Max zoom 4x
        scale.value = withTiming(newScale);
        savedScale.value = newScale;
        runOnJS(handleZoomChange)(true);
    };

    const handleZoomOut = () => {
        const newScale = Math.max(scale.value / 1.5, 1);
        scale.value = withTiming(newScale);
        savedScale.value = newScale;
        if (newScale === 1) {
            runOnJS(handleZoomChange)(false);
            translateX.value = withTiming(0);
            translateY.value = withTiming(0);
            savedTranslateX.value = 0;
            savedTranslateY.value = 0;
        }
    };


    return (
        <GestureHandlerRootView style={{ flex: 1, justifyContent: 'center', alignItems: 'center', position: 'relative' }}>
            <GestureDetector gesture={composed}>
                <Animated.View style={[{ width, height }, animatedStyle]}>
                    <Image
                        source={{ uri }}
                        style={{ width: '100%', height: '100%' }}
                        contentFit="contain"
                        pointerEvents={Platform.OS === 'web' ? 'none' : 'auto'}
                    />
                </Animated.View>
            </GestureDetector>

            {/* Web Zoom Controls */}
            {Platform.OS === 'web' && (
                <View style={styles.webControls}>
                    <TouchableOpacity onPress={handleZoomIn} style={styles.controlBtn}>
                        <Icon name="zoom-in-filled" size={24} color="white" />
                    </TouchableOpacity>

                    <TouchableOpacity onPress={handleZoomOut} style={styles.controlBtn}>
                        <Icon name="zoom-out-filled" size={24} color="white" />
                    </TouchableOpacity>

                    <TouchableOpacity onPress={reset} style={styles.controlBtn}>
                        <Icon name="arrow-maximize" size={24} color="white" />
                    </TouchableOpacity>
                </View>
            )}
        </GestureHandlerRootView>
    );
};

const styles = StyleSheet.create({
    webControls: {
        position: 'absolute',
        top: 20,
        right: 20,
        flexDirection: 'row',
        gap: 12,
        alignItems: 'center'
    },
    controlBtn: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: 'rgba(0,0,0,0.6)',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.2)'
    },
});
