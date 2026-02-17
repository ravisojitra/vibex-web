"use client";

import { useIsStreaming } from "@/stores/messages-store";
import { Loader2 } from "lucide-react";

export function StreamingLoader() {
    const isStreaming = useIsStreaming();

    if (!isStreaming) return null;

    return (
        <div className="absolute inset-0 top-[48px] z-50 bg-background backdrop-blur-sm flex items-center justify-center">
            <div className="flex flex-col items-center gap-3">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <p className="text-sm font-medium">Generating code...</p>
                <p className="text-xs text-muted-foreground">Preview will refresh automatically</p>
            </div>
        </div>
    );
}