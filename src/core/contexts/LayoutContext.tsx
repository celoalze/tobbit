import React, { createContext, useContext, useState, useCallback, ReactNode, useEffect, useMemo } from 'react';
import { useWindowDimensions } from 'react-native';
import { usePathname } from 'expo-router';

// Layout breakpoints
const MOBILE_BREAKPOINT = 768;
const TABLET_BREAKPOINT = 1024;

type LayoutMode = 'mobile' | 'tablet' | 'desktop';
export type SectionType = 'inbox' | 'search' | 'messages' | 'notifications' | 'bookmarks' | 'lists' | 'settings' | 'you';

interface LayoutContextType {
    layoutMode: LayoutMode;
    isMobile: boolean;
    isTablet: boolean;
    isDesktop: boolean;
    screenWidth: number;
    screenHeight: number;
    showDetailsPanel: boolean;
    setShowDetailsPanel: (show: boolean) => void;
    toggleDetailsPanel: () => void;
    activeSection: SectionType;
    setActiveSection: (section: SectionType) => void;
    sectionHistory: Partial<Record<SectionType, string>>;
}

const LayoutContext = createContext<LayoutContextType | undefined>(undefined);

export const LayoutProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const { width, height } = useWindowDimensions();
    const [showDetailsPanel, setShowDetailsPanel] = useState(false);
    const [activeSection, setActiveSection] = useState<SectionType>('inbox');
    const [sectionHistory, setSectionHistory] = useState<Partial<Record<SectionType, string>>>({
        inbox: '/inbox',
        search: '/search',
        messages: '/messages',
        notifications: '/notifications',
        you: '/you',
        bookmarks: '/you/bookmarks',
        lists: '/you/lists',
        settings: '/settings',
    });
    const pathname = usePathname();
    const normalizedPathname = useMemo(() => pathname.replace(/\/\([^/]+\)/g, ''), [pathname]);

    const layoutMode: LayoutMode =
        width < MOBILE_BREAKPOINT ? 'mobile' :
            width < TABLET_BREAKPOINT ? 'tablet' : 'desktop';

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

    const value: LayoutContextType = {
        layoutMode,
        isMobile: layoutMode === 'mobile',
        isTablet: layoutMode === 'tablet',
        isDesktop: layoutMode === 'desktop',
        screenWidth: width,
        screenHeight: height,
        showDetailsPanel,
        setShowDetailsPanel,
        toggleDetailsPanel,
        activeSection,
        setActiveSection,
        sectionHistory,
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
