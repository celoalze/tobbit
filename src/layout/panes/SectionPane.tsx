import React from 'react';
import { View } from 'react-native';

import { Pane } from './Pane';
import { useLayout } from '@/core/contexts/LayoutContext';

// Import Screen Components to render manually
// Note: Relative imports are used to reach into the app directory.
// Ideally these screens should be in src/features for clearer architecture.
import InboxScreen from '../../../app/(main)/(tabs)/inbox/index';
import SearchScreen from '../../../app/(main)/(tabs)/search/index';
import NotificationsScreen from '../../../app/(main)/(tabs)/notifications/index';
import YouScreen from '../../../app/(main)/(tabs)/you/index';
import BookmarksScreen from '../../../app/(main)/(tabs)/you/bookmarks';
import ListsScreen from '../../../app/(main)/(tabs)/you/lists/index';
// Settings might be complex if it has sub-routes.
import SettingsScreen from '../../../app/(main)/(tabs)/settings/index';
import MessagesScreen from '../../../app/(main)/(tabs)/messages/index';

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
 *    - Default is 'inbox'.
 * 
 * Note: Screen components are imported and rendered directly to ensure a single source
 * of truth for each section's header and content (avoids duplication).
 */
export const SectionPane = React.memo<SectionPaneProps>(({
    width = 380,
    renderSlot = false,
    showFeed = false, // Ignored in favor of context unless needed for override
    children,
}) => {
    const { activeSection } = useLayout();

    const renderManualSection = () => {
        switch (activeSection) {
            case 'you':
                return <YouScreen />;
            case 'search':
                return <SearchScreen />;
            case 'notifications':
                return <NotificationsScreen />;
            case 'bookmarks':
                return <BookmarksScreen />;
            case 'lists':
                return <ListsScreen />;
            case 'settings':
                return <SettingsScreen />;
            case 'messages':
                return <MessagesScreen embedded />;
            case 'inbox':
            default:
                // Use InboxScreen directly - single source of truth for the inbox header
                // Pass embedded=true to skip the Screen wrapper on desktop
                return <InboxScreen embedded />;
        }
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

