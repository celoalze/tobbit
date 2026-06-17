import React, { createContext, useContext, useState, useCallback, ReactNode, useEffect, useMemo } from 'react';
import { useWindowDimensions } from 'react-native';
import { usePathname } from 'expo-router';
import { breakpoints } from '@/design/tokens/layout';
import type { LayoutMode } from '@/core/hooks/useLayoutMode';

export type SectionType = 'inbox' | 'search' | 'messages' | 'notifications' | 'bookmarks' | 'lists' | 'settings' | 'you' | 'liked';

interface LayoutContextType {
    layoutMode: LayoutMode;
    isMobile: boolean;
    isTablet: boolean;
    isDesktop: boolean;
    /** True when screen is wide enough for 3-column layout (≥1440px) */
    isWide: boolean;
    screenWidth: number;
    screenHeight: number;
    showDetailsPanel: boolean;
    setShowDetailsPanel: (show: boolean) => void;
    toggleDetailsPanel: () => void;
    activeSection: SectionType;
    setActiveSection: (section: SectionType) => void;
    sectionHistory: Partial<Record<SectionType, string>>;
    /** Content to render in the 3rd column (detail/info panel). Null = panel hidden. */
    detailContent: React.ReactNode | null;
    /** Set content for the 3rd column. Pass null to hide the panel. */
    setDetailContent: (content: React.ReactNode | null) => void;
    /** Whether the screen is wide enough to show the detail panel */
    canShowDetailPanel: boolean;
}

const LayoutContext = createContext<LayoutContextType | undefined>(undefined);

export const LayoutProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const { width, height } = useWindowDimensions();
    const [showDetailsPanel, setShowDetailsPanel] = useState(false);
    const [activeSection, setActiveSection] = useState<SectionType>('inbox');
    const [detailContent, setDetailContent] = useState<React.ReactNode | null>(null);
    const [sectionHistory, setSectionHistory] = useState<Partial<Record<SectionType, string>>>({
        inbox: '/inbox',
        search: '/search',
        messages: '/messages',
        notifications: '/notifications',
        you: '/you',
        bookmarks: '/bookmarks',
        lists: '/lists',
        settings: '/settings',
        liked: '/liked',
    });
    const pathname = usePathname();
    const normalizedPathname = useMemo(() => pathname.replace(/\/\([^/]+\)/g, ''), [pathname]);

    const layoutMode: LayoutMode =
        width < breakpoints.mobile ? 'mobile' :
            width < breakpoints.tablet ? 'tablet' :
                width < breakpoints.wide ? 'desktop' : 'wide';

    const canShowDetailPanel = layoutMode === 'wide';

    const toggleDetailsPanel = useCallback(() => {
        setShowDetailsPanel(prev => !prev);
    }, []);

    const getSectionFromPath = useCallback((path: string): SectionType | null => {
        if (path === '/' || path.startsWith('/inbox')) return 'inbox';
        if (path.startsWith('/search')) return 'search';
        if (path.startsWith('/messages')) return 'messages';
        if (path.startsWith('/notifications')) return 'notifications';
        if (path.startsWith('/you/bookmarks') || path.startsWith('/more/bookmarks') || path.startsWith('/bookmarks')) return 'bookmarks';
        if (path.startsWith('/you/lists') || path.startsWith('/more/lists') || path.startsWith('/lists')) return 'lists';
        if (path.startsWith('/you') || path.startsWith('/more')) return 'you';
        if (path.startsWith('/settings')) return 'settings';
        if (path.startsWith('/liked')) return 'liked';
        return null;
    }, []);

    useEffect(() => {
        const section = getSectionFromPath(normalizedPathname);
        if (!section) return;

        const historyPath = normalizedPathname === '/' ? '/inbox' : normalizedPathname;
        setActiveSection(section);
        setSectionHistory(prev => {
            if (prev[section] === historyPath) return prev;
            return { ...prev, [section]: historyPath };
        });
    }, [getSectionFromPath, normalizedPathname]);

    // Clear detail content when navigating away from detail routes
    useEffect(() => {
        const section = getSectionFromPath(normalizedPathname);
        if (section) {
            // Navigated to a section route — clear detail panel and reset visibility
            setDetailContent(null);
            setShowDetailsPanel(false);
        }
    }, [normalizedPathname, getSectionFromPath]);

    const value: LayoutContextType = {
        layoutMode,
        isMobile: layoutMode === 'mobile',
        isTablet: layoutMode === 'tablet',
        isDesktop: layoutMode === 'desktop' || layoutMode === 'wide',
        isWide: layoutMode === 'wide',
        screenWidth: width,
        screenHeight: height,
        showDetailsPanel,
        setShowDetailsPanel,
        toggleDetailsPanel,
        activeSection,
        setActiveSection,
        sectionHistory,
        detailContent,
        setDetailContent,
        canShowDetailPanel,
    };

    return (
        <LayoutContext.Provider value={value}>
            {children}
        </LayoutContext.Provider>
    );
};

export const useLayout = (): LayoutContextType => {
    const context = useContext(LayoutContext);
    if (!context) {
        throw new Error('useLayout must be used within a LayoutProvider');
    }
    return context;
};

export default LayoutContext;

