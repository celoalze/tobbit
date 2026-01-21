import React, { createContext, useContext, useState, useCallback } from 'react';

interface AuthModalContextType {
    isModalVisible: boolean;
    openModal: (message?: string) => void;
    closeModal: () => void;
    modalMessage?: string;
}

const AuthModalContext = createContext<AuthModalContextType>({
    isModalVisible: false,
    openModal: () => { },
    closeModal: () => { },
});

export const useAuthModal = () => useContext(AuthModalContext);

export const AuthModalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [isModalVisible, setIsModalVisible] = useState(false);
    const [modalMessage, setModalMessage] = useState<string | undefined>(undefined);

    const openModal = useCallback((message?: string) => {
        setModalMessage(message);
        setIsModalVisible(true);
    }, []);

    const closeModal = useCallback(() => {
        setIsModalVisible(false);
        setModalMessage(undefined);
    }, []);

    return (
        <AuthModalContext.Provider value={{ isModalVisible, openModal, closeModal, modalMessage }}>
            {children}
        </AuthModalContext.Provider>
    );
};
