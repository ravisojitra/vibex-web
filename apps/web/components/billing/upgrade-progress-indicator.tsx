"use client";

import { Loader2, CheckCircle2, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatTokens } from "@/stores/billing-store";

interface UpgradeProgressIndicatorProps {
    toPlanName: string;
    expectedTokens: number;
    isComplete?: boolean;
    className?: string;
}

export function UpgradeProgressIndicator({
    toPlanName,
    expectedTokens,
    isComplete = false,
    className,
}: UpgradeProgressIndicatorProps) {
    return (
        <div
            className={cn(
                "flex items-center gap-3 p-4 rounded-lg border",
                isComplete
                    ? "bg-green-500/10 border-green-500/30"
                    : "bg-primary/5 border-primary/30 animate-pulse",
                className
            )}
        >
            <div className="shrink-0">
                {isComplete ? (
                    <CheckCircle2 className="h-5 w-5 text-green-500" />
                ) : (
                    <Loader2 className="h-5 w-5 text-primary animate-spin" />
                )}
            </div>
            <div className="flex-1 min-w-0">
                <p className="font-medium text-sm">
                    {isComplete ? "Upgrade Complete!" : `Upgrading to ${toPlanName}...`}
                </p>
                <p className="text-xs text-muted-foreground">
                    {isComplete ? (
                        <>
                            <Zap className="inline h-3 w-3 mr-1" />
                            +{formatTokens(expectedTokens)} tokens credited
                        </>
                    ) : (
                        "Processing payment and crediting tokens..."
                    )}
                </p>
            </div>
        </div>
    );
}
