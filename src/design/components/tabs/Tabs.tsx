import React, { useEffect } from 'react';
import { View, ScrollView, StyleSheet, ViewStyle, Platform } from 'react-native';
import { useAppTheme } from '@/core/hooks/useAppTheme';
import { Tab } from './Tab';
import { IconName } from '@/design/tokens/iconography';
import { IconProps } from '@/design/components/icons';
import { useDragScroll } from '@/core/hooks/useDragScroll';

export interface TabItem {
    id: string;
    label?: string;
    icon?: IconName;
    badge?: number | string;
    disabled?: boolean;
}

export interface TabsProps {
    tabs: TabItem[];
    value: string;
    onChange: (id: string) => void;
    variant?: 'primary' | 'secondary';
    scrollable?: boolean;
    iconPosition?: 'leading' | 'top' | 'trailing';
    contentContainerStyle?: ViewStyle;
    style?: ViewStyle;
    draggable?: boolean;
    iconSize?: IconProps['size'];
    activeColor?: string;
    inactiveColor?: string;
}

export const Tabs = ({
    tabs,
    value,
    onChange,
    variant = 'secondary',
    scrollable = false,
    iconPosition = 'top',
    contentContainerStyle,
    style,
    draggable = false,
    iconSize,
    activeColor,
    inactiveColor,
}: TabsProps) => {
    const { theme } = useAppTheme();
    const { ref: scrollViewRef, onMouseDown, onMouseUp, onMouseMove, onMouseLeave, cursor } = useDragScroll(draggable);

    // Optional: Auto-scroll to active tab logic could go here, 
    // but requires measuring layout which is complex without index.

    const renderTabs = () => {
        return tabs.map((tab) => (
            <View key={tab.id} style={scrollable ? {} : { flex: 1 }}>
                <Tab
                    label={tab.label}
                    icon={tab.icon}
                    badge={tab.badge}
                    isActive={value === tab.id}
                    onPress={() => onChange(tab.id)}
                    iconPosition={iconPosition}
                    disabled={tab.disabled}
                    variant={variant}
                    iconSize={iconSize}
                    activeColor={activeColor}
                    inactiveColor={inactiveColor}
                />
            </View>
        ));
    };

    if (scrollable) {
        return (
            <View
                style={[
                    styles.container,
                    { backgroundColor: theme.colors.background },
                    style,
                    Platform.OS === 'web' && draggable ? { cursor } as any : undefined
                ]}
                // @ts-ignore - web only events
                onMouseDown={onMouseDown}
                onMouseUp={onMouseUp}
                onMouseMove={onMouseMove}
                onMouseLeave={onMouseLeave}
            >
                <ScrollView
                    ref={scrollViewRef}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={[
                        styles.scrollContent,
                        contentContainerStyle
                    ]}
                >
                    {renderTabs()}
                </ScrollView>
            </View>
        );
    }

    return (
        <View style={[styles.container, { backgroundColor: theme.colors.background }, style]}>
            <View style={[styles.fixedContent, contentContainerStyle]}>
                {renderTabs()}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        width: '100%',
        minHeight: 48,
    },
    scrollContent: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    fixedContent: {
        flexDirection: 'row',
        alignItems: 'center',
        width: '100%',
    },
});
