"use client";

import { create } from "zustand";
import type { ChatMessage } from "@/types/chat";

interface MessagesState {
    messages: ChatMessage[];
    isStreaming: boolean;
    setMessages: (messages: ChatMessage[] | ((prev: ChatMessage[]) => ChatMessage[])) => void;
    setIsStreaming: (streaming: boolean) => void;
}

export const useMessagesStore = create<MessagesState>((set) => ({
    messages: [],
    isStreaming: false,
    setMessages: (messages) =>
        set((state) => ({
            messages: typeof messages === "function" ? messages(state.messages) : messages,
        })),
    setIsStreaming: (isStreaming) => set({ isStreaming }),
}));

// Selector hooks for optimized subscriptions
export const useMessages = () => useMessagesStore((state) => state.messages);
export const useIsStreaming = () => useMessagesStore((state) => state.isStreaming);
export const useSetMessages = () => useMessagesStore((state) => state.setMessages);
export const useSetIsStreaming = () => useMessagesStore((state) => state.setIsStreaming);

// Initialize messages (call this from your layout component)
export const initializeMessages = (initialMessages: ChatMessage[]) => {
    useMessagesStore.setState({ messages: initialMessages });
};
