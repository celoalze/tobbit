import React from 'react';
import { View } from 'react-native';

import { Pane } from './Pane';
import { useLayout } from '@/core/contexts/LayoutContext';
import { paneWidths } from '@/design/tokens/layout';
import { SECTION_REGISTRY } from '@/layout/sections';

interface SectionPaneProps {
    /** Override width */
    width?: number;
    /** Whether the Slot is being rendered inside this pane (for Section Routes) */
    renderSlot?: boolean;
    /** whether to show inbox (legacy prop, now handled via activeSection logic if needed) */
    showFeed?: boolean;
    /** Children (typically the Slot component when renderSlot is true) */
    children?: React.ReactNode;
}

/**
 * SectionPane renders the left column (Column 1) on desktop.
 *
 * Logic:
 * 1. If `renderSlot` is true (URL is exactly a section route), render `children` (Slot).
 * 2. If `renderSlot` is false (URL is a Page/Detail route), we are in "Persistent Mode".
 *    - We use `activeSection` from LayoutContext to decide what to show in Column 1.
 *    - Screens vêm do SECTION_REGISTRY — nova seção = 1 entrada no registry.
 *
 * Note: Screen components are rendered directly to ensure a single source
 * of truth for each section's header and content (avoids duplication).
 */
export const SectionPane = React.memo<SectionPaneProps>(({
    width = paneWidths.section,
    renderSlot = false,
    showFeed = false, // Ignored in favor of context unless needed for override
    children,
}) => {
    const { activeSection } = useLayout();

    const renderManualSection = () => {
        const def = SECTION_REGISTRY[activeSection] ?? SECTION_REGISTRY.inbox;
        const Component = def.Component;
        // `embedded` pula o wrapper Screen (desktop já tem as colunas).
        // Telas que não declaram a prop simplesmente a ignoram.
        return <Component embedded />;
    };

    // If renderSlot is true, the Router has placed the content here (URL matches section).
    // If renderSlot is false, we are strictly in "Secondary Mode" (Column 1 support).
    // In Secondary Mode, we use activeSection context.
    const content = renderSlot ? children : renderManualSection();

    return (
        <Pane
            type="section"
            width={width}
            showBorder={true}
            testID="section-pane"
        >
            <View style={{ flex: 1 }}>
                {content}
            </View>
        </Pane>
    );
});

SectionPane.displayName = 'SectionPane';

export default SectionPane;

