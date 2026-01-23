import React from 'react';
import { Platform } from 'react-native';

interface DragScrollState {
    isDragging: boolean;
    startX: number;
    scrollLeft: number;
}

export const useDragScroll = (enabled: boolean) => {
    const ref = React.useRef<any>(null);
    const [cursor, setCursor] = React.useState<'grab' | 'grabbing'>('grab');
    const stateRef = React.useRef<DragScrollState>({
        isDragging: false,
        startX: 0,
        scrollLeft: 0,
    });

    const isWeb = Platform.OS === 'web';

    const onMouseDown = (event: React.MouseEvent) => {
        if (!enabled || !isWeb || !ref.current) return;
        stateRef.current.isDragging = true;
        stateRef.current.startX = event.pageX;
        stateRef.current.scrollLeft = ref.current.scrollLeft || 0;
        setCursor('grabbing');
    };

    const onMouseUp = () => {
        if (!enabled || !isWeb) return;
        stateRef.current.isDragging = false;
        setCursor('grab');
    };

    const onMouseLeave = () => {
        if (!enabled || !isWeb) return;
        stateRef.current.isDragging = false;
        setCursor('grab');
    };

    const onMouseMove = (event: React.MouseEvent) => {
        if (!enabled || !isWeb || !ref.current || !stateRef.current.isDragging) return;
        const distance = event.pageX - stateRef.current.startX;
        ref.current.scrollLeft = stateRef.current.scrollLeft - distance;
    };

    return {
        ref,
        cursor,
        onMouseDown,
        onMouseUp,
        onMouseMove,
        onMouseLeave,
    };
};
