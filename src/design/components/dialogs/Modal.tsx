// Modal - Cross-platform modal wrapper
// Replaces Paper's Modal/Portal

import React from 'react';
import {
    Modal as RNModal,
    View,
    StyleSheet,
    Pressable,
    ViewStyle,
    KeyboardAvoidingView,
    Platform,
} from 'react-native';
import { useTheme } from '@/design/theme';

export interface ModalProps {
    visible: boolean;
    onDismiss: () => void;
    children: React.ReactNode;
    contentContainerStyle?: ViewStyle;
    /**
     * If true, tapping the backdrop will dismiss the modal
     */
    dismissable?: boolean;
    /**
     * Animation type
     */
    animationType?: 'none' | 'slide' | 'fade';
}

export function Modal({
    visible,
    onDismiss,
    children,
    contentContainerStyle,
    dismissable = true,
    animationType = 'fade',
}: ModalProps) {
    const theme = useTheme();

    return (
        <RNModal
            visible={visible}
            transparent
            animationType={animationType}
            onRequestClose={onDismiss}
        >
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                style={styles.container}
            >
                <Pressable
                    style={[styles.backdrop, { backgroundColor: theme.colors.scrim }]}
                    onPress={dismissable ? onDismiss : undefined}
                >
                    <Pressable
                        style={[
                            styles.content,
                            {
                                backgroundColor: theme.colors.surface,
                                borderRadius: theme.radius.lg,
                            },
                            contentContainerStyle,
                        ]}
                        // Prevent press from propagating to backdrop
                        onPress={(e) => e.stopPropagation()}
                    >
                        {children}
                    </Pressable>
                </Pressable>
            </KeyboardAvoidingView>
        </RNModal>
    );
}

/**
 * Portal - No-op wrapper for compatibility
 * React Native doesn't need Portals like Paper does
 */
export function Portal({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    backdrop: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
    },
    content: {
        maxWidth: '100%',
        maxHeight: '90%',
        padding: 24,
        ...Platform.select({
            web: {
                boxShadow: '0 4px 16px rgba(0,0,0,0.2)',
            },
            default: {
                elevation: 8,
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.2,
                shadowRadius: 16,
            },
        }),
    },
});
