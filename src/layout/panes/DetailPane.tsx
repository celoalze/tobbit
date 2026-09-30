import React from 'react';
import { View, StyleSheet, Platform, Animated } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { Pane } from './Pane';
import { useAppTheme } from '@/core/hooks/useAppTheme';
import { paneWidths } from '@/design/tokens/layout';

interface DetailPaneProps {
    /** Content to render inside the detail panel */
    children: React.ReactNode;
    /** Override width (defaults to paneWidths.detail) */
    width?: number;
    /** Whether to show the left border */
    showBorder?: boolean;
    /** Test ID for testing */
    testID?: string;
}

/**
 * DetailPane - Contextual right panel (Column 3) for desktop layouts.
 *
 * Renders a fixed-width panel on the right side of the layout that displays
 * contextual information based on the current content in Column 2:
 * - Post view → Author profile info
 * - Chat view → Group/contact info
 * - Profile view → Media gallery, lists, similar profiles
 *
 * The panel is collapsible with a slide animation. It's designed to only
 * appear in the 'wide' layout mode (≥1440px).
 *
 * Follows the pattern of Telegram Web / WhatsApp Web right-side info panels.
 */
export const DetailPane = React.memo<DetailPaneProps>(({
    children,
    width = paneWidths.detail,
    showBorder = true,
    testID = 'detail-pane',
}) => {
    const { theme } = useAppTheme();

    // Slide-in animation (pulada com reduced motion — acessibilidade)
    const slideAnim = React.useRef(new Animated.Value(width)).current;
    const [isAnimating, setIsAnimating] = React.useState(true);
    const reduceMotion = useReducedMotion();

    React.useEffect(() => {
        if (reduceMotion) {
            slideAnim.setValue(0);
            setIsAnimating(false);
            return;
        }
        setIsAnimating(true);
        Animated.timing(slideAnim, {
            toValue: 0,
            duration: 200,
            useNativeDriver: Platform.OS !== 'web',
        }).start(() => {
            setIsAnimating(false);
        });
    }, [slideAnim, width, reduceMotion]);

    return (
        <Animated.View
            style={[
                styles.container,
                {
                    width,
                    borderLeftWidth: showBorder ? 1 : 0,
                    borderLeftColor: theme.colors.border,
                    backgroundColor: theme.colors.background,
                    transform: [{ translateX: slideAnim }],
                },
            ]}
            testID={testID}
        >
            <View style={styles.content}>
                {children}
            </View>
        </Animated.View>
    );
});

DetailPane.displayName = 'DetailPane';

const styles = StyleSheet.create({
    container: {
        height: '100%',
        // Web-specific scrolling
        ...Platform.select({
            web: {
                // @ts-ignore - web-only property
                overflowY: 'auto',
                overflowX: 'hidden',
            },
            default: {},
        }),
    },
    content: {
        flex: 1,
    },
});

export default DetailPane;
