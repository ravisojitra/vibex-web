"use client";

import { memo, useMemo } from "react";
import { PreviewFrame } from "./preview-frame";
import { CodeEditorPanel } from "./codeEditor";
import { PREVIEW_TABS } from "@/constants";
import { usePreviewDevice } from "@/stores/preview-store";
import { DBProject } from "@/types/chat";
import { DatabasePanel } from "../supabase-manager";
import { Integrations } from "./integrations";
import { AssetsPanel } from "./assets";

interface PreviewContentProps {
    chat: DBProject;
    className?: string;
    activeTab?: string;
}

export const PreviewContent = memo(function PreviewContent({
    chat,
    className,
    activeTab = PREVIEW_TABS.PREVIEW,
}: PreviewContentProps) {
    const { deviceSize } = usePreviewDevice();
    // Memoize tab visibility to prevent unnecessary re-renders
    const tabVisibility = useMemo(() => ({
        [PREVIEW_TABS.PREVIEW]: activeTab === PREVIEW_TABS.PREVIEW,
        [PREVIEW_TABS.CODE]: activeTab === PREVIEW_TABS.CODE,
        [PREVIEW_TABS.DATABASE]: activeTab === PREVIEW_TABS.DATABASE,
        [PREVIEW_TABS.INTEGRATION]: activeTab === PREVIEW_TABS.INTEGRATION,
        [PREVIEW_TABS.ASSETS]: activeTab === PREVIEW_TABS.ASSETS,
    }), [activeTab]);

    // Device size dimensions
    const deviceDimensions = useMemo(() => {
        // Mobile projects (Expo) have a custom dashboard layout that needs full width
        if (chat.projectType === 'mobile') {
            return { width: "100%", maxWidth: "100%" };
        }

        switch (deviceSize) {
            case "mobile":
                return { width: "375px", maxWidth: "375px" };
            case "tablet":
                return { width: "768px", maxWidth: "768px" };
            case "desktop":
            default:
                return { width: "100%", maxWidth: "100%" };
        }
    }, [deviceSize, chat.projectType]);

    return (
        <div className={`flex-1 overflow-auto rounded-b-lg relative ${className || ""}`}>
            {/* Preview Tab - Always rendered but hidden when not active */}
            <div
                className={`absolute inset-0 flex items-center justify-center overflow-hidden ${tabVisibility[PREVIEW_TABS.PREVIEW] ? '' : 'invisible'}`}
                style={{ zIndex: tabVisibility[PREVIEW_TABS.PREVIEW] ? 1 : 0 }}
            >
                <div
                    className="transition-all duration-300 h-full"
                    style={{
                        width: deviceDimensions.width,
                        maxWidth: deviceDimensions.maxWidth,
                    }}
                >
                    <PreviewFrame chat={chat} />
                </div>
            </div>

            {/* Code Tab - Always rendered but hidden when not active */}
            <div
                className={`absolute inset-0 bg-background ${tabVisibility[PREVIEW_TABS.CODE] ? '' : 'invisible'}`}
                style={{ zIndex: tabVisibility[PREVIEW_TABS.CODE] ? 1 : 0 }}
            >
                <CodeEditorPanel />
            </div>

            {/* Database Tab */}
            <div
                className={`absolute inset-0 bg-background ${tabVisibility[PREVIEW_TABS.DATABASE] ? '' : 'invisible'}`}
                style={{ zIndex: tabVisibility[PREVIEW_TABS.DATABASE] ? 1 : 0 }}
            >
                <DatabasePanel />
            </div>

            {/* Integration Tab - Placeholder */}
            <div
                className={`absolute inset-0 bg-background ${tabVisibility[PREVIEW_TABS.INTEGRATION] ? '' : 'invisible'}`}
                style={{ zIndex: tabVisibility[PREVIEW_TABS.INTEGRATION] ? 1 : 0 }}
            >
                <Integrations />
            </div>

            {/* Assets Tab */}
            <div
                className={`absolute inset-0 bg-background ${tabVisibility[PREVIEW_TABS.ASSETS] ? '' : 'invisible'}`}
                style={{ zIndex: tabVisibility[PREVIEW_TABS.ASSETS] ? 1 : 0 }}
            >
                <AssetsPanel chat={chat} />
            </div>
        </div>
    );
});
