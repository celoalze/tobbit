
import React from 'react';
import { View, StyleSheet, StyleProp, ViewStyle, Dimensions } from 'react-native';
import { FlashList, FlashListProps, ListRenderItem } from '@shopify/flash-list';
import { Image, ImageSource } from 'expo-image';
import { useTheme } from '@/design/theme';
import { spacing } from '@/design/tokens/spacing';
import { TouchableRipple } from '@/design/components/buttons/TouchableRipple';
import { Icon } from '@/design/components/icons';
import { IconName } from '@/design/tokens/iconography';
import { AppText } from '@/design/components/typography/AppText';

// --- Interfaces ---

export interface GridsProps<T> extends Omit<FlashListProps<T>, 'renderItem' | 'numColumns'> {
    data: ReadonlyArray<T> | null | undefined;
    renderItem: ListRenderItem<T>;
    numColumns?: number;
    gap?: number;
    isLoading?: boolean; // For future skeleton support
}

export interface GridItemProps {
    children?: React.ReactNode;
    source?: ImageSource | string;
    variant?: 'cover' | 'content';
    onPress?: () => void;
    onLongPress?: () => void;
    style?: StyleProp<ViewStyle>;
    overlay?: React.ReactNode;
    icon?: IconName; // For quick icon overlays like "play" or "multiple"
    label?: string; // For text overlays
    testID?: string;
    recyclingKey?: string;
}

// --- Components ---

/**
 * GridItem
 * A square (1:1 aspect ratio) item for use inside Grids.
 * Supports 'cover' mode for full-bleed images/video thumbnails.
 */
const GridItem = ({
    children,
    source,
    variant = 'cover',
    onPress,
    onLongPress,
    style,
    overlay,
    icon,
    label,
    testID,
    recyclingKey,
}: GridItemProps) => {
    const theme = useTheme();

    const ContentWrapper = onPress || onLongPress ? TouchableRipple : View;

    const renderContent = () => {
        if (variant === 'cover' && source) {
            return (
                <>
                    <Image
                        source={source}
                        style={StyleSheet.absoluteFill}
                        contentFit="cover"
                        cachePolicy="memory-disk"
                        recyclingKey={recyclingKey}
                    />
                    <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.03)' }]} />
                </>
            );
        }
        return children;
    };

    const renderOverlay = () => {
        if (overlay) return <View style={styles.overlayContainer}>{overlay}</View>;

        if (icon || label) {
            return (
                <View style={[styles.overlayContainer, styles.defaultOverlay]}>
                    {icon && <Icon name={icon} size={20} color="white" style={styles.overlayIcon} />}
                    {label && (
                        <AppText variant="caption" style={styles.overlayText}>
                            {label}
                        </AppText>
                    )}
                </View>
            );
        }
        return null;
    };

    return (
        <View style={[styles.itemContainer, { backgroundColor: theme.colors.surfaceAlt }, style]} testID={testID}>
            <ContentWrapper
                onPress={onPress}
                onLongPress={onLongPress}
                style={styles.touchable}
            >
                {renderContent()}
                {renderOverlay()}
            </ContentWrapper>
        </View>
    );
};

/**
 * Grids
 * A highly performant reusable grid list based on FlashList.
 * Enforces `numColumns` (default 3) and manages generic spacing/layout.
 */
function Grids<T>({
    data,
    renderItem,
    numColumns = 3,
    gap = 1, // Default to 1px hairline gap
    contentContainerStyle,
    ...props
}: GridsProps<T>) {

    // We pass the gap to the separate item components or handle it via a wrapper.
    // However, FlashList doesn't support 'gap' style natively in all versions perfectly for columns.
    // A robust way for simple uniform grids is to use a wrapper in renderItem that applies padding.
    // BUT, for 1:1 grids with hairlines, typically we just want the items to be tight.
    // Let's implement a wrapper render that injects the column/margin logic if needed.
    // For now, simpler is better: rely on the user to sizing or let the View flex.

    // Actually, to support "gaps" properly with FlashList 3-column, we usually rely on ItemSeparatorComponent for rows,
    // and internal padding for columns. 
    // BUT matching the "Instagram" style: it's easier if we just assume the Items are 100% width of their column slot.
    // Then we use `ItemSeparatorComponent` for vertical spacing. 
    // Horizontal spacing is trickier.

    // Strategy: We will inject a wrapper `View` around the item with padding if gap > 0.
    // However, padding reduces the item size.
    // Standard solution: `gap` prop acts as margin.

    // Given the request for "1.1 blocks... 3 columns", and the reference image showing tight packing (likely 1px or 2px).
    // Use `columnWrapperStyle`? FlashList invokes `renderItem` for every item, it handles columns internally.

    // Let's stick to the cleanest implementations: 
    // Standard FlashList with estimatedItemSize.

    const theme = useTheme();

    return (
        <View style={styles.container}>
            <FlashList
                data={data}
                renderItem={renderItem}
                numColumns={numColumns}
                estimatedItemSize={Dimensions.get('window').width / numColumns}
                ItemSeparatorComponent={() => <View style={{ height: gap }} />}
                // We can't easy do horizontal separators in FlashList column logic without custom native configs or internal padding.
                // For a truly robust reusable grid, we often rely on the item itself having a small border or padding,
                // OR we accept that horizontal gap might need a specific `columnWrapper` (not available in FlashList same way as FlatList).
                // WORKAROUND: For 3 columns, typically we just force the item width to be (Screen / 3) - gap.
                // But FlashList handles layout.

                // Let's use `contentContainerStyle` to add outer padding if needed (not requested).

                // For horizontal gaps: The easiest way is usually to effectively ignoring them or using a wrapper in RenderItem.
                // We will skip complex gap logic for now and assume the `renderItem` produces a block that fills the column.
                // A common pattern for tiled grids is `borderRight` / `borderBottom` on items.

                {...props}
            />
        </View>
    );
}

// --- Styles ---

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    itemContainer: {
        flex: 1,
        aspectRatio: 1,
        position: 'relative',
        overflow: 'hidden',
        // Optional: Add a hairline border to simulate gap if needed, or rely on parent bg.
        margin: 0.5, // Simple trick for uniformly distributed gaps if the background is the gap color.
    },
    touchable: {
        flex: 1,
        width: '100%',
        height: '100%',
    },
    overlayContainer: {
        ...StyleSheet.absoluteFillObject,
        justifyContent: 'flex-start',
        alignItems: 'flex-end',
        padding: spacing.xs,
        zIndex: 2,
    },
    defaultOverlay: {
        justifyContent: 'flex-start',
        alignItems: 'flex-end',
        // No background for top-right icons
    },
    overlayIcon: {
        textShadowColor: 'rgba(0,0,0,0.5)',
        textShadowOffset: { width: 0, height: 1 },
        textShadowRadius: 3,
    },
    overlayText: {
        color: 'white',
        fontWeight: '600',
        textShadowColor: 'rgba(0,0,0,0.6)',
        textShadowOffset: { width: 0, height: 1 },
        textShadowRadius: 2,
    }
});

// --- Exports ---

// Attach subcomponents
const GridsComponent = Grids as typeof Grids & {
    Item: typeof GridItem;
};
GridsComponent.Item = GridItem;

export { GridsComponent as Grids };
export type { GridsProps as GridsComponentProps };
