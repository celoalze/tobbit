import React, { useEffect, useState } from 'react';
import { View, StyleSheet, Animated, Platform } from 'react-native';
import { useTheme } from '@/design/theme';
import { AppLogoIcon } from '@/design/tokens/iconography';

interface SplashScreenProps {
    onFinish: () => void;
    minimumDuration?: number;
}

/**
 * Custom Splash Screen component similar to Twitter/X
 * Shows app logo centered with theme-aware colors and fade animation
 */
export const SplashScreen: React.FC<SplashScreenProps> = ({
    onFinish,
    minimumDuration = 1500,
}) => {
    const [fadeAnim] = useState(new Animated.Value(1));
    const theme = useTheme();

    useEffect(() => {
        // Wait for minimum duration, then fade out
        const timer = setTimeout(() => {
            Animated.timing(fadeAnim, {
                toValue: 0,
                duration: 400,
                useNativeDriver: Platform.OS !== 'web',
            }).start(() => {
                onFinish();
            });
        }, minimumDuration);

        return () => clearTimeout(timer);
    }, [fadeAnim, minimumDuration, onFinish]);

    return (
        <Animated.View
            style={[
                styles.container,
                {
                    opacity: fadeAnim,
                    backgroundColor: theme.colors.background,
                }
            ]}
        >
            <View style={styles.logoContainer}>
                <AppLogoIcon size={80} color={theme.colors.primary} />
            </View>
        </Animated.View>
    );
};

const styles = StyleSheet.create({
    container: {
        ...StyleSheet.absoluteFillObject,
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 9999,
    },
    logoContainer: {
        justifyContent: 'center',
        alignItems: 'center',
    },
});

export default SplashScreen;
