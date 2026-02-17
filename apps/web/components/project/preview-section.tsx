"use client";

import { useState, useCallback } from "react";
import { Tabs } from "@/components/ui/tabs";
import { FeatureTabs } from "./feature-tabs";
import { PreviewContent } from "./preview-content";
import { Button } from "../ui/button";
import { ChevronLeft, ChevronsLeft, ChevronsRight } from "lucide-react";
import { ControlsRow } from "./controls-row";
import { StreamingLoader } from "./streaming-loader";
import { PREVIEW_TABS } from "@/constants";
import { DBProject } from "@/types/chat";

interface PreviewSectionProps {
    chat: DBProject;
    setShowPreview: (show: boolean) => void;
    setShowChat: (show: boolean) => void;
    isFullscreen?: boolean;
    onFullscreenToggle?: () => void;
}

export function PreviewSection({
    chat,
    setShowPreview,
    setShowChat,
    isFullscreen: externalFullscreen,
    onFullscreenToggle
}: PreviewSectionProps) {
    const isFullscreen = externalFullscreen ?? false;
    const [activeTab, setActiveTab] = useState<string>(PREVIEW_TABS.PREVIEW);

    const handleFullscreen = useCallback(() => {
        onFullscreenToggle?.();
    }, [onFullscreenToggle]);

    return (
        <div className="relative flex h-full w-full flex-col rounded-lg border border-border">
            {/* <StreamingLoader /> */}
            <Tabs value={activeTab} onValueChange={setActiveTab} className="flex h-full w-full flex-col gap-0">
                {/* Header with all controls */}
                <div className="flex flex-col gap-2 border-b border-border bg-card px-2 py-1 rounded-t-lg">

                    {/* Desktop Layout */}
                    <div className="hidden items-center justify-between gap-2 lg:flex">
                        <div className="flex items-center gap-2 h-full">
                            <Button
                                size="icon"
                                variant="ghost"
                                onClick={handleFullscreen}
                                className="h-5 w-5"
                                title="Toggle fullscreen"
                            >
                                {isFullscreen ? (
                                    <ChevronsRight className="h-[14px] w-[14px]" />
                                ) : (
                                    <ChevronsLeft className="h-[14px] w-[14px]" />
                                )}
                            </Button>
                            <FeatureTabs activeTab={activeTab} setActiveTab={setActiveTab} />
                        </div>
                        <ControlsRow
                            activeTab={activeTab}
                        />
                    </div>

                    {/* Mobile Layout */}
                    <div className="flex flex-col gap-2 lg:hidden">
                        <div className="flex items-center gap-2">
                            <Button
                                className="lg:hidden h-5 w-5"
                                onClick={() => {
                                    setShowPreview(false);
                                    setShowChat(true);
                                }}
                                size="icon"
                                variant="ghost"
                            >
                                <ChevronLeft className="h-[14px] w-[14px]" />
                            </Button>
                            <FeatureTabs activeTab={activeTab} setActiveTab={setActiveTab} />
                        </div>

                        <ControlsRow
                            activeTab={activeTab}
                        />
                    </div>
                </div>

                {/* Content Area */}
                <PreviewContent
                    chat={chat}
                    activeTab={activeTab}
                />
            </Tabs>
        </div>
    );
}