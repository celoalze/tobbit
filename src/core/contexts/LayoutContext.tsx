import React, { createContext, useContext, useState, useCallback, ReactNode, useEffect, useMemo } from 'react';
import { useWindowDimensions } from 'react-native';
import { usePathname } from 'expo-router';
import { breakpoints } from '@/design/tokens/layout';
import type { LayoutMode } from '@/core/hooks/useLayoutMode';
import { SECTION_REGISTRY, matchSection, normalizeAppPath } from '@/layout/sections';
import type { SectionType } from '@/layout/sections';

// Re-export para compatibilidade: importe o tipo de '@/layout/sections' em código novo.
export type { SectionType };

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
    const [sectionHistory, setSectionHistory] = useState<Partial<Record<SectionType, string>>>(() =>
        Object.fromEntries(
            Object.values(SECTION_REGISTRY).map((def) => [def.key, def.route]),
        ) as Record<SectionType, string>,
    );
    const pathname = usePathname();
    const normalizedPathname = useMemo(() => normalizeAppPath(pathname), [pathname]);

    const layoutMode: LayoutMode =
        width < breakpoints.mobile ? 'mobile' :
            width < breakpoints.tablet ? 'tablet' :
                width < breakpoints.wide ? 'desktop' : 'wide';

    const canShowDetailPanel = layoutMode === 'wide';

    const toggleDetailsPanel = useCallback(() => {
        setShowDetailsPanel(prev => !prev);
    }, []);

    const getSectionFromPath = useCallback((path: string): SectionType | null => {
        return matchSection(path);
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

    // Memoizado: sem isso, CADA resize/frame recriava o value e re-renderizava
    // a árvore inteira (todos os consumidores do contexto) — jank no drag de resize web.
    const value: LayoutContextType = useMemo(
        () => ({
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
        }),
        [
            layoutMode,
            width,
            height,
            showDetailsPanel,
            toggleDetailsPanel,
            activeSection,
            sectionHistory,
            detailContent,
            canShowDetailPanel,
        ],
    );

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

