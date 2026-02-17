"use client";

import type { ChatMessage, AppUsage, Attachment, DBProject, CustomUIDataTypes } from "@/types/chat";
import type { DataUIPart } from "ai";
import { MultimodalInput } from "../chat/multimodal-input";
import { Messages } from "../chat/messages";
import { useEffect, useRef, useState, useCallback } from "react";
import { useChat } from "@ai-sdk/react";
import { useChatVisibility } from "@/hooks/use-chat-visibility";
import { useSWRConfig } from "swr";
import { useSetIsStreaming } from "@/stores/messages-store";
import { useFilesStore, useFiles } from "@/stores/files-store";
import { useDataStream } from "../chat/data-stream-provider";
import { generateUUID } from "@/lib/utils";
import { DefaultChatTransport } from "ai";
import { unstable_serialize } from "swr/infinite";
import { getChatHistoryPaginationKey } from "../sidebar/sidebar-history";
import { ChatSDKError } from "@/lib/errors";
import { toast } from "sonner";
import { useArtifactSelector } from "@/hooks/use-artifact";
import { fetcher } from "@/lib/callApi";
import { AggregatedTodoList } from "../chat/aggregated-todo-list";
import type { Action } from "@/types/actions";
import { useAIFix, usePreviewActions, useVisualInspector } from "@/stores/preview-store";
import { InsufficientTokensMessage } from "../chat/insufficient-tokens-message";

interface ChatPanelProps {
    id: string;
    chat: DBProject;
    initialMessages: ChatMessage[];
    initialChatModel: string;
    isReadonly: boolean;
    onCodingStarted?: (started: boolean) => void;
    hasPreviewContent: boolean;
}

export function ChatPanel({
    id,
    chat,
    initialMessages,
    initialChatModel,
    isReadonly,
    onCodingStarted,
}: ChatPanelProps) {
    const { visibilityType } = useChatVisibility({
        chatId: id,
        initialVisibilityType: chat.visibility,
    });

    const { mutate } = useSWRConfig();
    const { setDataStream } = useDataStream();
    const setIsStreaming = useSetIsStreaming();

    const [input, setInput] = useState<string>("");
    const [usage, setUsage] = useState<AppUsage | undefined>(chat.lastContext ?? undefined);
    const [currentModelId, setCurrentModelId] = useState(initialChatModel);
    const [insufficientTokensError, setInsufficientTokensError] = useState<{
        currentBalance: number;
        requiredTokens: number;
    } | null>(null);
    const currentModelIdRef = useRef(currentModelId);
    const [selectedActions, setSelectedActions] = useState<Action[]>([]);
    const selectedActionsRef = useRef(selectedActions);
    const files = useFiles();
    const { refreshIframe } = usePreviewActions();

    useEffect(() => {
        currentModelIdRef.current = currentModelId;
    }, [currentModelId]);

    useEffect(() => {
        selectedActionsRef.current = selectedActions;
    }, [selectedActions]);

    const {
        messages,
        setMessages,
        sendMessage,
        status,
        stop,
        regenerate,
        addToolOutput
    } = useChat<ChatMessage>({
        id,
        messages: initialMessages,
        experimental_throttle: 100,
        generateId: generateUUID,
        resume: true,
        transport: new DefaultChatTransport({
            api: `/agent`,
            fetch: fetcher,
            prepareSendMessagesRequest(request) {
                setIsStreaming(true);
                setSelectedActions([]);
                setInsufficientTokensError(null); // Clear any previous token error
                console.log("prepared msgss => ", request.messages)
                return {
                    body: {
                        projectId: request.id,
                        message: request.messages.at(-1),
                        selectedChatModel: currentModelIdRef.current,
                        selectedVisibilityType: visibilityType,
                        selectedActions: selectedActionsRef.current.map(i => i.id),
                        messages: request.messages,
                        ...request.body,
                    },
                };
            },
            prepareReconnectToStreamRequest({ id: chatId }) {
                setIsStreaming(true);
                return {
                    api: `/agent/${chatId}/stream`,
                    credentials: 'include',
                };
            },
        }),
        onData: (dataPart) => {
            setDataStream((ds) => (ds ? [...ds, dataPart as DataUIPart<CustomUIDataTypes>] : []));
            if (dataPart.type === "data-usage") {
                setUsage(dataPart.data as AppUsage);
            }
            if (dataPart.type === "data-agent-invoked") {
                const data = dataPart.data as unknown as { agentName?: string };
                if (data?.agentName === "Coding") {
                    onCodingStarted?.(true);
                }
            }
            if (dataPart.type === "data-search-agent-progress") {
                console.log(dataPart)
            }
        },
        onFinish: async () => {
            console.log("onFinish---------------------------->")
            setIsStreaming(false);
            await Promise.all([
                refreshIframe(),
                useFilesStore.getState().fetchFiles(id),
            ]);
            mutate(unstable_serialize(getChatHistoryPaginationKey));
        },
        // async onToolCall({ toolCall }) {
        //     if (toolCall.dynamic) return;
        //     if(toolCall.toolName === "use_database_agent"){

        //     }
        // },
        onError: (error) => {
            setIsStreaming(false);
            if (error?.message?.includes('204') || error?.message?.includes('resume')) {
                return;
            }
            // Don't show error toast if user manually stopped the generation
            if (error?.message?.includes('abort') || error?.name === 'AbortError') {
                return;
            }
            // Handle insufficient tokens error
            if (error instanceof ChatSDKError && error.type === 'payment_required') {
                const tokenData = (error as ChatSDKError & { tokenData?: { currentBalance: number; requiredTokens: number } }).tokenData;
                setInsufficientTokensError({
                    currentBalance: tokenData?.currentBalance ?? 0,
                    requiredTokens: tokenData?.requiredTokens ?? 50000,
                });
                return;
            }
            if (error instanceof ChatSDKError) {
                toast.error(error.message);
            }
        },
    });

    const [hasProcessedInitialMessage, setHasProcessedInitialMessage] = useState(false);

    useEffect(() => {
        if (hasProcessedInitialMessage) return;

        const messageKey = `pending_message_${id}`;
        const storedMessage = sessionStorage.getItem(messageKey);

        if (storedMessage) {
            try {
                const message = JSON.parse(storedMessage) as { message: ChatMessage, selectedActions: Action[] };
                selectedActionsRef.current = message.selectedActions;
                sendMessage(message.message);
                sessionStorage.removeItem(messageKey);
                setHasProcessedInitialMessage(true);
            } catch (error) {
                console.error("Failed to parse stored message:", error);
                sessionStorage.removeItem(messageKey);
            }
        } else {
            setHasProcessedInitialMessage(true);
        }
    }, [id, sendMessage, hasProcessedInitialMessage]);

    const [attachments, setAttachments] = useState<Attachment[]>([]);
    const isArtifactVisible = useArtifactSelector((state) => state.isVisible);

    const { aiFixRequest: pendingFixRequest, clearAIFix: clearFixRequest } = useAIFix();
    const { disable: disableVisualInspector } = useVisualInspector();

    // Wrap stop function to ensure streaming state is properly cleared
    const handleStop = useCallback(() => {
        try {
            stop();
            setIsStreaming(false);
        } catch (error) {
            console.error('[ChatPanel] Error stopping stream:', error);
            setIsStreaming(false);
        }
    }, [stop, setIsStreaming]);

    // ❌ Remove useAutoResume - it's handled by resume: true now
    // useAutoResume({
    //     autoResume: true,
    //     initialMessages,
    //     resumeStream,
    //     setMessages,
    // });

    useEffect(() => {
        if (!pendingFixRequest) return;
        disableVisualInspector();
        sendMessage({
            role: "user",
            parts: [
                {
                    type: "data-error-fix" as const,
                    data: {
                        errorMessage: pendingFixRequest.errorMessage || '',
                        errorStack: pendingFixRequest.errorStack,
                        navigationUrl: pendingFixRequest.navigationUrl,
                    },
                } as any,
            ],
        });
        clearFixRequest();
    }, [pendingFixRequest, sendMessage, clearFixRequest, disableVisualInspector]);

    console.log("messages", messages);
    return (
        <div className="relative overscroll-behavior-contain flex h-dvh min-w-0 touch-pan-y flex-col bg-background">
            <Messages
                chatId={id}
                isArtifactVisible={isArtifactVisible}
                isReadonly={isReadonly}
                messages={messages}
                regenerate={regenerate}
                selectedModelId={initialChatModel}
                setMessages={setMessages}
                status={status}
                votes={[]}
                sendMessage={sendMessage}
                addToolOutput={addToolOutput}
            />

            <div className="sticky bottom-0 items-center z-1 mx-auto flex w-full max-w-4xl flex-col gap-2 border-t-0 bg-background px-2 pb-3 md:pl-2 md:pr-0 md:pb-4">
                {insufficientTokensError && (
                    <InsufficientTokensMessage
                        currentBalance={insufficientTokensError.currentBalance}
                        requiredTokens={insufficientTokensError.requiredTokens}
                        onClose={() => setInsufficientTokensError(null)}
                    />
                )}
                <AggregatedTodoList messages={messages} />
                {!isReadonly && (
                    <MultimodalInput
                        attachments={attachments}
                        chatId={id}
                        input={input}
                        messages={messages}
                        onModelChange={setCurrentModelId}
                        selectedModelId={currentModelId}
                        selectedVisibilityType={visibilityType}
                        sendMessage={sendMessage}
                        setAttachments={setAttachments}
                        setInput={setInput}
                        setMessages={setMessages}
                        status={status}
                        stop={handleStop}
                        usage={usage}
                        selectedActions={selectedActions}
                        setSelectedActions={setSelectedActions}
                        availableFiles={files}
                        placeholder={`Send a message (type "/" for actions, "@" for files)...`}
                    />
                )}
            </div>
        </div>
    );
}