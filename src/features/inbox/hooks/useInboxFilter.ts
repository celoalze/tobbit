import { useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { APP_ID } from '@/core/config';

const STORAGE_KEY = `${APP_ID}_selected_feed_v1`;

export const useInboxFilter = (initialValue: string = 'following') => {
    const [selectedFeed, setSelectedFeedState] = useState<string>(initialValue);
    const [isLoaded, setIsLoaded] = useState(false);

    // Load saved filter on mount
    useEffect(() => {
        const loadFeed = async () => {
            try {
                const saved = await AsyncStorage.getItem(STORAGE_KEY);
                if (saved) {
                    setSelectedFeedState(saved);
                }
            } catch (e) {
                console.warn('Failed to load selected feed from storage', e);
            } finally {
                setIsLoaded(true);
            }
        };
        loadFeed();
    }, []);

    // Intercept setter to save to storage
    const setSelectedFeed = useCallback(async (feed: string) => {
        setSelectedFeedState(feed);
        try {
            await AsyncStorage.setItem(STORAGE_KEY, feed);
        } catch (e) {
            console.warn('Failed to save selected feed to storage', e);
        }
    }, []);

    return {
        selectedFeed,
        setSelectedFeed,
        isLoaded
    };
};
