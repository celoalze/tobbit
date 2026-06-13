import React from 'react';
import { ScrollView, StyleSheet, View, Platform, StyleProp, ViewStyle, Pressable } from 'react-native';
import { useTheme } from '@/design/theme';
import { AppText } from '@/design/components/typography/AppText';
import { spacing } from '@/design/tokens/spacing';
import { fontWeight } from '@/design/tokens/typography';
import { radius } from '@/design/tokens/radius';

export interface ChipItem {
    id: string;
    label: string;
    icon?: string;
}

interface ChipsProps {
    items: ChipItem[];
    selectedId: string;
    onSelect: (id: string) => void;
    style?: StyleProp<ViewStyle>;
    contentContainerStyle?: StyleProp<ViewStyle>;
}

export const Chips = ({ items, selectedId, onSelect, style, contentContainerStyle }: ChipsProps) => {
    const theme = useTheme();
    const scrollViewRef = React.useRef<ScrollView>(null);
    const isDragging = React.useRef(false);
    const startX = React.useRef(0);
    const scrollLeft = React.useRef(0);

    const onMouseDown = (e: any) => {
        if (Platform.OS !== 'web' || !scrollViewRef.current) return;
        isDragging.current = true;
        // @ts-ignore - internal property of ScrollView on web
        const domNode = scrollViewRef.current.getScrollableNode();

        startX.current = e.nativeEvent.pageX - domNode.offsetLeft;
        scrollLeft.current = domNode.scrollLeft;
        domNode.style.cursor = 'grabbing';
        domNode.style.userSelect = 'none';
    };

    const onMouseLeave = () => {
        if (Platform.OS !== 'web' || !isDragging.current || !scrollViewRef.current) return;
        isDragging.current = false;
        // @ts-ignore
        const domNode = scrollViewRef.current.getScrollableNode();
        domNode.style.cursor = 'grab';
        domNode.style.userSelect = 'auto';
    };

    const onMouseUp = () => {
        if (Platform.OS !== 'web' || !isDragging.current || !scrollViewRef.current) return;
        isDragging.current = false;
        // @ts-ignore
        const domNode = scrollViewRef.current.getScrollableNode();
        domNode.style.cursor = 'grab';
        domNode.style.userSelect = 'auto';
    };

    const onMouseMove = (e: any) => {
        if (Platform.OS !== 'web' || !isDragging.current || !scrollViewRef.current) return;
        e.preventDefault();
        // @ts-ignore
        const domNode = scrollViewRef.current.getScrollableNode();
        const x = e.nativeEvent.pageX - domNode.offsetLeft;
        const walk = (x - startX.current) * 1.5;
        domNode.scrollLeft = scrollLeft.current - walk;
    };

    const handlePress = (id: string) => {
        onSelect(id);
    };

    const webProps = Platform.OS === 'web' ? {
        onMouseDown,
        onMouseLeave,
        onMouseUp,
        onMouseMove,
    } : {};

    return (
        <View style={[
            styles.container,
            Platform.OS === 'web' && styles.webContainer,
            style
        ]}>
            <ScrollView
                ref={scrollViewRef}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={[styles.contentContainer, contentContainerStyle]}
                style={[Platform.OS === 'web' && { cursor: 'grab' } as any]}
                {...webProps}
            >
                {items.map((item) => {
                    const isActive = item.id === selectedId;
                    return (
                        <Pressable
                            key={item.id}
                            onPress={() => handlePress(item.id)}
                            style={({ pressed }) => [
                                styles.chip,
                                {
                                    backgroundColor: isActive ? theme.colors.primary : 'transparent',
                                    borderWidth: 1,
                                    borderColor: isActive ? theme.colors.primary : theme.colors.border,
                                },
                                Platform.OS !== 'android' && pressed && { opacity: 0.7 },
                            ]}
                        >
                            <AppText
                                variant="caption"
                                style={{
                                    color: isActive ? '#FFFFFF' : theme.colors.textSecondary,
                                    fontWeight: isActive ? fontWeight.semiBold : fontWeight.regular,
                                }}
                            >
                                {item.label}
                            </AppText>
                        </Pressable>
                    );
                })}
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        paddingVertical: spacing.sm,
        paddingHorizontal: spacing.sm,
    },
    webContainer: {
        width: '100%',
        alignSelf: 'center'
    },
    contentContainer: {
        alignItems: 'center',
    },
    chip: {
        marginRight: spacing.xs,
        borderRadius: radius.full,
        height: 32,
        paddingHorizontal: spacing.sm,
        justifyContent: 'center',
        alignItems: 'center',
    }
});
