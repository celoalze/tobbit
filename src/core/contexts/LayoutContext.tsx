import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { useWindowDimensions } from 'react-native';

// Layout breakpoints
const MOBILE_BREAKPOINT = 768;
const TABLET_BREAKPOINT = 1024;

type LayoutMode = 'mobile' | 'tablet' | 'desktop';
type SectionType = 'inbox' | 'search' | 'notifications' | 'saved' | 'lists' | 'settings';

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
}

const LayoutContext = createContext<LayoutContextType | undefined>(undefined);

export const LayoutProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const { width, height } = useWindowDimensions();
    const [showDetailsPanel, setShowDetailsPanel] = useState(false);
    const [activeSection, setActiveSection] = useState<SectionType>('inbox');

    const layoutMode: LayoutMode =
        width < MOBILE_BREAKPOINT ? 'mobile' :
            width < TABLET_BREAKPOINT ? 'tablet' : 'desktop';

    const toggleDetailsPanel = useCallback(() => {
        setShowDetailsPanel(prev => !prev);
    }, []);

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
