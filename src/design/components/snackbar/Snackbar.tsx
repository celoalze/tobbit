import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/design/theme';
import { spacing } from '@/design/tokens/spacing';
import { radius } from '@/design/tokens/radius';
import { AppText } from '@/design/components/typography/AppText';

type SnackbarOptions = {
    message: string;
    actionLabel?: string;
    onAction?: () => void;
    durationMs?: number;
};

type SnackbarContextValue = {
    showSnackbar: (options: SnackbarOptions) => void;
    hideSnackbar: () => void;
};

const SnackbarContext = createContext<SnackbarContextValue | undefined>(undefined);

export const useSnackbar = () => {
    const ctx = useContext(SnackbarContext);
    if (!ctx) throw new Error('useSnackbar must be used within a SnackbarProvider');
    return ctx;
};

export const SnackbarProvider = ({ children }: { children: React.ReactNode }) => {
    const [options, setOptions] = useState<SnackbarOptions | null>(null);
    const [visible, setVisible] = useState(false);
    const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const anim = useRef(new Animated.Value(0)).current;

    const hideSnackbar = useCallback(() => {
        if (!visible) return;
        Animated.timing(anim, {
            toValue: 0,
            duration: 180,
            useNativeDriver: false,
        }).start(() => {
            setVisible(false);
            setOptions(null);
        });
        // Fallback in case the animation callback doesn't fire (web edge cases).
        setTimeout(() => {
            setVisible(false);
            setOptions(null);
        }, 220);
    }, [anim, visible]);

    const showSnackbar = useCallback((next: SnackbarOptions) => {
        if (hideTimerRef.current) {
            clearTimeout(hideTimerRef.current);
            hideTimerRef.current = null;
        }
        setOptions(next);
        setVisible(true);
        anim.setValue(0);
        Animated.timing(anim, {
            toValue: 1,
            duration: 220,
            useNativeDriver: false,
        }).start();
        const duration = next.durationMs ?? 4000;
        hideTimerRef.current = setTimeout(hideSnackbar, duration);
    }, [anim, hideSnackbar]);

    useEffect(() => {
        return () => {
            if (hideTimerRef.current) {
                clearTimeout(hideTimerRef.current);
            }
        };
    }, []);

    const value = useMemo(() => ({ showSnackbar, hideSnackbar }), [showSnackbar, hideSnackbar]);

    return (
        <SnackbarContext.Provider value={value}>
            {children}
            <SnackbarRenderer
                visible={visible}
                options={options}
                anim={anim}
                onDismiss={hideSnackbar}
            />
        </SnackbarContext.Provider>
    );
};

const SnackbarRenderer = ({
    visible,
    options,
    anim,
    onDismiss,
}: {
    visible: boolean;
    options: SnackbarOptions | null;
    anim: Animated.Value;
    onDismiss: () => void;
}) => {
    const theme = useTheme();
    const insets = useSafeAreaInsets();

    if (!visible || !options) return null;

    const translateY = anim.interpolate({
        inputRange: [0, 1],
        outputRange: [24, 0],
    });

    return (
        <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
            <View style={[styles.container, { paddingBottom: insets.bottom + spacing.md }]}>
                <Animated.View
                    style={[
                        styles.snackbar,
                        {
                            backgroundColor: theme.colors.surface,
                            shadowColor: theme.colors.textPrimary,
                            transform: [{ translateY }],
                            opacity: anim,
                        },
                    ]}
                >
                    <AppText
                        variant="body"
                        style={{ color: theme.colors.textPrimary, flex: 1 }}
                        numberOfLines={2}
                    >
                        {options.message}
                    </AppText>
                    {options.actionLabel && options.onAction && (
                        <TouchableOpacity
                            onPress={() => {
                                options.onAction?.();
                                onDismiss();
                            }}
                            style={styles.action}
                        >
                            <AppText
                                variant="body"
                                style={{ color: theme.colors.primary, fontWeight: '700' }}
                            >
                                {options.actionLabel}
                            </AppText>
                        </TouchableOpacity>
                    )}
                </Animated.View>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        alignItems: 'center',
        paddingHorizontal: spacing.md,
    },
    snackbar: {
        width: '100%',
        maxWidth: 520,
        borderRadius: radius.lg,
        paddingVertical: spacing.sm,
        paddingHorizontal: spacing.md,
        flexDirection: 'row',
        alignItems: 'center',
        shadowOpacity: 0.25,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 6 },
        elevation: 6,
    },
    action: {
        marginLeft: spacing.md,
        paddingVertical: spacing.xxs,
        paddingHorizontal: spacing.xs,
    },
});
