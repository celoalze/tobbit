import { ChatBskyConvoDefs, ChatBskyActorDefs } from '@atproto/api';

export type ConvoView = ChatBskyConvoDefs.ConvoView;
export type MessageView = ChatBskyConvoDefs.MessageView;
export type DeletedMessageView = ChatBskyConvoDefs.DeletedMessageView;
export type SystemMessageView = ChatBskyConvoDefs.SystemMessageView;
export type MessageRef = ChatBskyConvoDefs.MessageRef;

export type DirectConvoMember = ChatBskyActorDefs.ProfileViewBasic;

export interface SendMessageInput {
    convoId: string;
    text: string;
}

export interface ConvoItemProps {
    convo: ConvoView;
    isActive: boolean;
    onPress: () => void;
}
