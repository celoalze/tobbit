import React, { useEffect, useRef } from 'react';
import { View, Platform } from 'react-native';

interface InfiniteScrollTriggerProps {
    onTrigger: () => void;
    enabled?: boolean;
}

export const InfiniteScrollTrigger: React.FC<InfiniteScrollTriggerProps> = ({ onTrigger, enabled = true }) => {
    const triggerRef = useRef<View>(null);

    useEffect(() => {
        if (Platform.OS !== 'web' || !enabled) return;

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0].isIntersecting) {
                    onTrigger();
                }
            },
            {
                root: null, // viewport
                rootMargin: '200px', // trigger before reaching the very bottom
                threshold: 0.1,
            }
        );

        // We need to use findNodeHandle or ref on a DOM element.
        // In React Native Web, View renders a div. We can try to attach the observer to the underlying DOM node.
        // However, triggerRef.current might be a React Component wrapper.
        // A simpler way in RN Web often involves `onLayout` or just trusting the ref helps.
        // Actually, avoiding complexity, let's use a simple div ref if possible or casting.

        const currentNode = (triggerRef.current as any);

        // In recent RN Web, refs on View point to the DOM node usually.
        if (currentNode) {
            observer.observe(currentNode);
        }

        return () => {
            if (currentNode) {
                observer.unobserve(currentNode);
            }
        };
    }, [onTrigger, enabled]);

    if (Platform.OS !== 'web') return null;

    return <View ref={triggerRef} style={{ height: 20 }} />;
};
