"use client";

import { useEffect } from "react";
import { Coins } from "lucide-react";
import { cn } from "@/lib/utils";
import {
    useBillingStore,
    useTokenBalance,
    useIsTokensLow,
    useIsTokensExhausted,
    formatTokens,
} from "@/stores/billing-store";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import Link from "next/link";

interface TokenBalanceIndicatorProps {
    className?: string;
    showTooltip?: boolean;
}

export function TokenBalanceIndicator({
    className,
    showTooltip = true,
}: TokenBalanceIndicatorProps) {
    const tokenBalance = useTokenBalance();
    const isLow = useIsTokensLow();
    const isExhausted = useIsTokensExhausted();
    const fetchBillingStatus = useBillingStore((s) => s.fetchBillingStatus);

    // Fetch billing status on mount
    useEffect(() => {
        fetchBillingStatus();
    }, [fetchBillingStatus]);

    // Don't render until we have data
    if (tokenBalance === null) {
        return null;
    }

    const indicator = (
        <Link
            href="/pricing"
            className={cn(
                "flex items-center gap-1.5 px-2 py-1 rounded-md text-sm cursor-pointer transition-colors",
                isExhausted && "bg-destructive/10 text-destructive hover:bg-destructive/20",
                isLow && !isExhausted && "bg-yellow-500/10 text-yellow-600 hover:bg-yellow-500/20",
                !isLow && "bg-muted text-muted-foreground hover:bg-muted/80",
                className
            )}
        >
            <Coins className="h-4 w-4" />
            <span className="font-medium">{formatTokens(tokenBalance)}</span>
        </Link>
    );

    if (!showTooltip) {
        return indicator;
    }

    return (
        <TooltipProvider>
            <Tooltip>
                <TooltipTrigger asChild>{indicator}</TooltipTrigger>
                <TooltipContent>
                    <p className="font-medium">Token Balance</p>
                    <p className="text-xs text-muted-foreground">
                        {tokenBalance.toLocaleString()} tokens
                    </p>
                    {isExhausted && (
                        <p className="text-xs text-destructive mt-1">
                            Purchase more credits to continue
                        </p>
                    )}
                    {isLow && !isExhausted && (
                        <p className="text-xs text-yellow-600 mt-1">
                            Balance is low. Consider purchasing more.
                        </p>
                    )}
                </TooltipContent>
            </Tooltip>
        </TooltipProvider>
    );
}
