import React, { useEffect, useRef } from 'react';
import { Platform, View, useWindowDimensions, ViewProps } from 'react-native';

interface VisibleTriggerProps extends ViewProps {
    onVisible: () => void;
    enabled?: boolean;
    buffer?: number; // Pixels below viewport to trigger (default 200)
    pollingInterval?: number;
    cooldownMs?: number;
}

/**
 * VisibleTrigger
 * Triggers onVisible when this component is within the viewport (plus buffer).
 * Uses polling (measureInWindow) to detect visibility in nested scroll contexts without relying on ScrollView events.
 */
export const VisibleTrigger = ({
    onVisible,
    enabled = true,
    buffer = 500, // Generous buffer for smooth infinite scroll
    pollingInterval = 500,
    cooldownMs = 1500,
    style,
    ...props
}: VisibleTriggerProps) => {
    const viewRef = useRef<View>(null);
    const { height: windowHeight } = useWindowDimensions();
    const onVisibleRef = useRef(onVisible);
    const lastFireRef = useRef(0);

    // Keep callback fresh
    useEffect(() => {
        onVisibleRef.current = onVisible;
    }, [onVisible]);

    useEffect(() => {
        if (!enabled) return;

        const now = Date.now();
        if (now - lastFireRef.current > cooldownMs) {
            checkVisibility();
        }

        if (Platform.OS === 'web' && typeof IntersectionObserver !== 'undefined') {
            const node = viewRef.current as any;
            if (!node) return;
            const observer = new IntersectionObserver(
                (entries) => {
                    const entry = entries[0];
                    if (!entry?.isIntersecting) return;
                    const ts = Date.now();
                    if (ts - lastFireRef.current < cooldownMs) return;
                    lastFireRef.current = ts;
                    onVisibleRef.current();
                },
                {
                    root: null,
                    rootMargin: `0px 0px ${buffer}px 0px`,
                    threshold: 0.01,
                }
            );
            observer.observe(node);
            return () => observer.disconnect();
        }

        const intervalId = setInterval(checkVisibility, pollingInterval);

        return () => clearInterval(intervalId);

        function checkVisibility() {
            if (!viewRef.current) return;

            viewRef.current.measureInWindow((x, y, width, height) => {
                // If y is 0 or undefined, it might be not rendered yet or offscreen in a way measure fails
                // But usually y > 0 means it's on screen or below.
                // We want to trigger when the TOP of the component is approaching the BOTTOM of the screen.
                // So if y < windowHeight + buffer

                // Also check if y > 0 to avoid triggering if it's way above (already passed) - though usually we want to load more when at bottom.
                // For infinite scroll at bottom, y being reasonably close to window height is key.

                const ts = Date.now();
                if (y > 0 && y < windowHeight + buffer && ts - lastFireRef.current >= cooldownMs) {
                    lastFireRef.current = ts;
                    onVisibleRef.current();
                }
            });
        }
    }, [enabled, windowHeight, buffer, pollingInterval, cooldownMs]);

    return <View ref={viewRef} style={style} {...props} />;
};
