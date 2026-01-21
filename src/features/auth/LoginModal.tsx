import React from 'react';
import { Dimensions } from 'react-native';
import { useTheme } from '@/design/theme';
import { Modal, Portal } from '@/design/components/dialogs';
import { Button } from '@/design/components/buttons';
import { IconButton } from '@/design/components/buttons';
import { useAuthModal } from '@/core/state/auth-modal';
import { BSKY_APP_BASE, APP_NAME } from '@/core/config';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { Stack } from '@/design/components/lists';
import { Row } from '@/design/components/lists';
import { AppText } from '@/design/components/typography/AppText';
import { spacing } from '@/design/tokens/spacing';

export const LoginModal = () => {
    const { isModalVisible, closeModal, modalMessage } = useAuthModal();
    const theme = useTheme();
    const router = useRouter();
    const { t } = useTranslation();

    const handleLoginNavigation = () => {
        closeModal();
        router.push('/(auth)/login');
    };

    const handleCreateAccount = () => {
        closeModal();
        router.push(BSKY_APP_BASE); // Redirect to Bluesky signup for now
    };

    return (
        <Portal>
            <Modal
                visible={isModalVisible}
                onDismiss={closeModal}
                contentContainerStyle={{
                    width: '100%',
                    maxWidth: 400,
                }}
            >
                <Row justify="flex-end" style={{ marginBottom: spacing.sm }}>
                    <IconButton
                        icon="DismissIcon"
                        size={24}
                        onPress={closeModal}
                    />
                </Row>

                <Stack align="center" gap="lg" style={{ paddingBottom: spacing.md }}>
                    <Image
                        source={require('../../../assets/images/icon.png')}
                        style={{ width: 64, height: 64, borderRadius: 16 }}
                        contentFit="contain"
                    />

                    <Stack align="center" gap="sm">
                        <AppText variant="h2" style={{ fontWeight: 'bold', textAlign: 'center' }}>
                            {modalMessage || t('auth.loginRequiredTitle', 'Log in to continue')}
                        </AppText>

                        <AppText variant="body" color={theme.colors.textSecondary} style={{ textAlign: 'center', paddingHorizontal: spacing.md }}>
                            {t('auth.loginRequiredMessage', { appName: APP_NAME }, `Connect to ${APP_NAME} to share your thoughts, discover what's happening, follow people, and more.`)}
                        </AppText>
                    </Stack>

                    <Stack style={{ width: '100%' }} gap="md">
                        <Button
                            variant="filled"
                            onPress={handleLoginNavigation}
                            fullWidth
                        >
                            {t('auth.login', 'Log In')}
                        </Button>

                        <Button
                            variant="outlined"
                            onPress={handleCreateAccount}
                            fullWidth
                        >
                            {t('auth.createAccount', 'Create Account')}
                        </Button>
                    </Stack>
                </Stack>
            </Modal>
        </Portal>
    );
};
