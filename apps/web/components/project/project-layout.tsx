"use client";

import { useState, useRef, useEffect, memo } from "react";
import { ChatPanel } from "./chat-panel";
import { PreviewSection } from "./preview-section";
import type { ChatMessage, DBProject } from "@/types/chat";
import { useIsMobile } from "@/hooks/use-mobile";
import { initializeMessages } from "@/stores/messages-store";
import { useFilesStore } from "@/stores/files-store";
import { usePreviewActions } from "@/stores/preview-store";
import { initializeProject } from "@/stores/project-store";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "../ui/resizable";
import { MessageSquare, Monitor } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ImperativePanelHandle } from "react-resizable-panels";

interface ProjectLayoutProps {
    id: string;
    chat: DBProject;
    initialMessages: ChatMessage[];
    isReadonly: boolean;
    initialChatModel: string;
}

const ProjectLayoutContent = memo(function ProjectLayoutContent({
    id,
    chat,
    initialMessages,
    isReadonly,
    initialChatModel
}: ProjectLayoutProps) {
    const [showChat, setShowChat] = useState(true);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [codingStarted, setCodingStarted] = useState(true);
    const { isMobile } = useIsMobile();
    const containerRef = useRef<HTMLDivElement>(null);
    const chatPanelRef = useRef<ImperativePanelHandle>(null);
    const previewPanelRef = useRef<ImperativePanelHandle>(null);
    const { initializePreview } = usePreviewActions();

    // Check if any message has gitCommitSha (check both initial and current messages)
    // Also enable preview if coding has started
    const hasGitCommitSha = initialMessages.some(m => !!m.gitCommitSha);
    const hasPreviewContent = hasGitCommitSha || codingStarted;
    const showPreview = hasPreviewContent && !isMobile;

    // Initialize stores on mount
    useEffect(() => {
        initializeProject(id, chat);
        initializeMessages(initialMessages);
        if (hasPreviewContent) {
            useFilesStore.getState().fetchFiles(id);
            initializePreview(id);
        }
    }, [id, chat, initialMessages, hasPreviewContent, initializePreview]);

    // Handle panel resizing when preview visibility changes
    useEffect(() => {
        if (!isMobile) {
            setTimeout(() => {
                if (showPreview) {
                    chatPanelRef.current?.resize(30);
                    previewPanelRef.current?.resize(70);
                } else {
                    chatPanelRef.current?.resize(100);
                    previewPanelRef.current?.collapse();
                }
            }, 0);
        }
    }, [showPreview, isMobile]);

    // Handle fullscreen toggle - prevent re-render of PreviewSection
    const handleFullscreenToggle = () => {
        setIsFullscreen(prev => {
            const newValue = !prev;
            if (newValue) {
                // Maximize: hide chat, expand preview to full width
                setShowChat(false);
                // Use requestAnimationFrame for smooth animation
                requestAnimationFrame(() => {
                    requestAnimationFrame(() => {
                        chatPanelRef.current?.collapse();
                        previewPanelRef.current?.resize(100);
                    });
                });
            } else {
                // Minimize: show chat, restore to 30/70 split
                setShowChat(true);
                // Use requestAnimationFrame for smooth animation
                requestAnimationFrame(() => {
                    requestAnimationFrame(() => {
                        chatPanelRef.current?.resize(30);
                        previewPanelRef.current?.resize(70);
                    });
                });
            }
            return newValue;
        });
    };

    // Handle coding started - enable preview
    const handleCodingStarted = (started: boolean) => {
        setCodingStarted(started);
    };

    // Mobile: show only chat or preview, not both
    useEffect(() => {
        if (isMobile && hasPreviewContent && !showChat) {
            setShowChat(false);
        }
    }, [isMobile, hasPreviewContent, showChat]);

    // Render mobile layout
    if (isMobile) {
        return (
            <div
                ref={containerRef}
                className="flex h-full w-full flex-col overflow-hidden p-1 relative"
            >
                {/* Chat Panel  */}
                <div
                    className={cn(
                        "absolute inset-0 h-full w-full transition-opacity duration-300 ease-in-out",
                        showChat ? "visible opacity-100" : "invisible opacity-0 pointer-events-none"
                    )}
                >
                    <ChatPanel
                        id={id}
                        chat={chat}
                        initialChatModel={initialChatModel}
                        initialMessages={initialMessages}
                        isReadonly={isReadonly}
                        onCodingStarted={handleCodingStarted}
                        hasPreviewContent={hasPreviewContent}
                    />
                </div>

                {/* Preview Panel */}
                {hasPreviewContent && (
                    <div
                        className={cn(
                            "absolute inset-0 h-full w-full transition-opacity duration-300 ease-in-out",
                            !showChat ? "visible opacity-100" : "invisible opacity-0 pointer-events-none"
                        )}
                    >
                        <PreviewSection
                            chat={chat}
                            setShowPreview={(show) => {
                                if (!show) {
                                    setShowChat(true);
                                }
                            }}
                            setShowChat={setShowChat}
                            isFullscreen={true}
                            onFullscreenToggle={() => {
                                setShowChat(true);
                            }}
                        />
                    </div>
                )}

                {/* Mobile Toggle Bar */}
                {hasPreviewContent && (
                    <div className="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-background/95 backdrop-blur-sm">
                        <div className="flex h-14 items-center justify-around px-2">
                            <button
                                onClick={() => setShowChat(true)}
                                className={cn(
                                    "flex flex-1 flex-col items-center justify-center gap-1 rounded-lg px-3 py-2 transition-colors",
                                    showChat
                                        ? "bg-accent text-accent-foreground"
                                        : "text-muted-foreground hover:bg-muted"
                                )}
                            >
                                <MessageSquare className="h-5 w-5" />
                                <span className="text-xs font-medium">Chat</span>
                            </button>
                            <button
                                onClick={() => setShowChat(false)}
                                className={cn(
                                    "flex flex-1 flex-col items-center justify-center gap-1 rounded-lg px-3 py-2 transition-colors",
                                    !showChat
                                        ? "bg-accent text-accent-foreground"
                                        : "text-muted-foreground hover:bg-muted"
                                )}
                            >
                                <Monitor className="h-5 w-5" />
                                <span className="text-xs font-medium">Preview</span>
                            </button>
                        </div>
                    </div>
                )}
            </div>
        );
    }

    // Desktop layout with resizable panels
    return (
        <div
            ref={containerRef}
            className="flex h-full w-full flex-col lg:flex-row overflow-hidden p-1 md:p-0"
        >
            <ResizablePanelGroup
                direction="horizontal"
                className="min-h-[200px] rounded-lg md:min-w-[450px] transition-all duration-400 ease-in-out"
            >
                {/* Chat Panel - Always rendered */}
                <ResizablePanel
                    ref={chatPanelRef}
                    defaultSize={showPreview ? 30 : 100}
                    minSize={0}
                    maxSize={70}
                    collapsible={true}
                    className="transition-all duration-400 ease-in-out"
                >
                    <div className="overflow-hidden h-full">
                        <ChatPanel
                            id={id}
                            chat={chat}
                            initialChatModel={initialChatModel}
                            initialMessages={initialMessages}
                            isReadonly={isReadonly}
                            onCodingStarted={handleCodingStarted}
                            hasPreviewContent={hasPreviewContent}
                        />
                    </div>
                </ResizablePanel>

                {/* Resizable Handle - Only show when preview is visible and chat is visible */}
                {showPreview && showChat && !isFullscreen && (
                    <ResizableHandle
                        withHandle
                        className="pr-3 pl-1 transition-opacity duration-400 ease-in-out"
                    />
                )}

                {/* Preview Panel - Always rendered, visibility controlled */}
                <ResizablePanel
                    ref={previewPanelRef}
                    defaultSize={showPreview ? 70 : 0}
                    minSize={showPreview ? 50 : 0}
                    collapsible={true}
                    className={`transition-all duration-400 ease-in-out mb-4 ${showPreview ? '' : 'hidden'}`}
                >
                    <div
                        className={cn(
                            "overflow-hidden h-full transition-opacity duration-400 ease-in-out",
                            showPreview ? "visible opacity-100" : "invisible opacity-0 pointer-events-none"
                        )}
                    >
                        <PreviewSection
                            chat={chat}
                            key={`preview-${id}`}
                            setShowPreview={() => { }}
                            setShowChat={setShowChat}
                            isFullscreen={isFullscreen}
                            onFullscreenToggle={handleFullscreenToggle}
                        />
                    </div>
                </ResizablePanel>
            </ResizablePanelGroup>
        </div>
    );
});

export function ProjectLayout(props: ProjectLayoutProps) {
    return <ProjectLayoutContent {...props} />;
}

