import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';

interface ComposerState {
    isOpen: boolean;
    replyTo?: {
        uri: string;
        cid: string;
        author: {
            did: string;
            handle: string;
            displayName?: string;
        };
    };
    quotePost?: {
        uri: string;
        cid: string;
    };
}

interface ComposerContextType {
    composerState: ComposerState;
    openComposer: (options?: Partial<ComposerState>) => void;
    closeComposer: () => void;
    openReply: (post: ComposerState['replyTo']) => void;
    openQuote: (post: ComposerState['quotePost']) => void;
}

const initialState: ComposerState = {
    isOpen: false,
};

const ComposerContext = createContext<ComposerContextType | undefined>(undefined);

export const ComposerProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [composerState, setComposerState] = useState<ComposerState>(initialState);

    const openComposer = useCallback((options?: Partial<ComposerState>) => {
        setComposerState({ ...initialState, isOpen: true, ...options });
    }, []);

    const closeComposer = useCallback(() => {
        setComposerState(initialState);
    }, []);

    const openReply = useCallback((replyTo: ComposerState['replyTo']) => {
        setComposerState({ isOpen: true, replyTo });
    }, []);

    const openQuote = useCallback((quotePost: ComposerState['quotePost']) => {
        setComposerState({ isOpen: true, quotePost });
    }, []);

    const value: ComposerContextType = {
        composerState,
        openComposer,
        closeComposer,
        openReply,
        openQuote,
    };

    return (
        <ComposerContext.Provider value={value}>
            {children}
        </ComposerContext.Provider>
    );
};

export const useComposer = (): ComposerContextType => {
    const context = useContext(ComposerContext);
    if (!context) {
        throw new Error('useComposer must be used within a ComposerProvider');
    }
    return context;
};

export default ComposerContext;
