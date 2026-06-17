import React from 'react';
import { View } from 'react-native';

import { Pane } from './Pane';
import { useLayout } from '@/core/contexts/LayoutContext';
import { paneWidths } from '@/design/tokens/layout';

// Import Screen Components from modular feature directories
import { InboxScreen } from '@/features/inbox/screens/InboxScreen';
import { SearchScreen } from '@/features/search';
import { NotificationsScreen } from '@/features/notifications';
import { MoreScreen as YouScreen } from '@/features/more/screens/MoreScreen';
import { BookmarksScreen } from '@/features/bookmarks/screens/BookmarksScreen';
import { ListsScreen } from '@/features/lists/screens/ListsScreen';
import { SettingsScreen } from '@/features/settings/screens/SettingsScreen';
import { MessagesScreen } from '@/features/messages/screens/MessagesScreen';
import { LikedScreen } from '@/features/liked';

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
    width = paneWidths.section,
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
            case 'liked':
                return <LikedScreen />;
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

