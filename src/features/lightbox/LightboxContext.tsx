import React, { createContext, useContext, useState, ReactNode, useCallback } from 'react';

export type LightboxMediaType = 'image' | 'video';

export interface LightboxMediaItem {
    type: LightboxMediaType;
    uri: string;
    // For video, we might need more info like poster, aspect ratio, etc.
    // normalizing to keep it simple for now
    poster?: string;
    aspectRatio?: number;
    original?: any; // Keep reference to original object if needed
}

interface LightboxContextType {
    isVisible: boolean;
    media: LightboxMediaItem[];
    currentIndex: number;
    openLightbox: (mediaItems: LightboxMediaItem[], initialIndex?: number) => void;
    closeLightbox: () => void;
}

const LightboxContext = createContext<LightboxContextType | undefined>(undefined);

export const LightboxProvider = ({ children }: { children: ReactNode }) => {
    const [isVisible, setIsVisible] = useState(false);
    const [media, setMedia] = useState<LightboxMediaItem[]>([]);
    const [currentIndex, setCurrentIndex] = useState(0);

    const openLightbox = useCallback((mediaItems: LightboxMediaItem[], initialIndex = 0) => {
        setMedia(mediaItems);
        setCurrentIndex(initialIndex);
        setIsVisible(true);
    }, []);

    const closeLightbox = useCallback(() => {
        setIsVisible(false);
        // Optional: clear media after animation or immediately?
        // setMedia([]); 
    }, []);

    return (
        <LightboxContext.Provider value={{ isVisible, media, currentIndex, openLightbox, closeLightbox }}>
            {children}
        </LightboxContext.Provider>
    );
};

export const useLightbox = () => {
    const context = useContext(LightboxContext);
    if (!context) {
        throw new Error('useLightbox must be used within a LightboxProvider');
    }
    return context;
};
