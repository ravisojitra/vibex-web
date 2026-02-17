"use client";

import { Sparkles, ArrowUpRight, Coins, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { formatTokens } from "@/stores/billing-store";

interface InsufficientTokensMessageProps {
    currentBalance?: number;
    requiredTokens?: number;
    className?: string;
    onClose?: () => void;
}

export function InsufficientTokensMessage({
    currentBalance = 0,
    requiredTokens = 50000,
    className,
    onClose,
}: InsufficientTokensMessageProps) {
    return (
        <div
            className={cn(
                "w-full max-w-2xl mx-auto my-4",
                className
            )}
        >
            <div className="relative overflow-hidden rounded-xl border border-amber-500/20 bg-gradient-to-br from-amber-950/40 via-background to-orange-950/30">
                {/* Decorative gradient orb */}
                <div className="absolute -top-12 -right-12 h-32 w-32 rounded-full bg-amber-500/10 blur-3xl" />
                <div className="absolute -bottom-8 -left-8 h-24 w-24 rounded-full bg-orange-500/10 blur-2xl" />

                <div className="relative p-5">
                    {/* Header with icon */}
                    <div className="flex items-start gap-3 mb-4">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 border border-amber-500/20">
                            <Coins className="h-5 w-5 text-amber-500" />
                        </div>
                        <div className="flex-1 min-w-0">
                            <h3 className="font-semibold text-foreground text-base">
                                Token Limit Reached
                            </h3>
                            <p className="text-sm text-muted-foreground mt-0.5">
                                Your remaining tokens are insufficient for this request
                            </p>
                        </div>
                        {onClose && (
                            <button
                                onClick={onClose}
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-muted/50 transition-colors"
                                aria-label="Close"
                            >
                                <X className="h-4 w-4 text-muted-foreground" />
                            </button>
                        )}
                    </div>

                    {/* Balance info */}
                    <div className="flex items-center gap-4 mb-5 p-3 rounded-lg bg-background/50 border border-border/50">
                        <div className="flex-1">
                            <p className="text-xs text-muted-foreground uppercase tracking-wide">Current Balance</p>
                            <p className="text-lg font-semibold text-foreground">
                                {formatTokens(currentBalance)} <span className="text-sm font-normal text-muted-foreground">tokens</span>
                            </p>
                        </div>
                        <div className="w-px h-10 bg-border" />
                        <div className="flex-1">
                            <p className="text-xs text-muted-foreground uppercase tracking-wide">Minimum Required</p>
                            <p className="text-lg font-semibold text-foreground">
                                {formatTokens(requiredTokens)} <span className="text-sm font-normal text-muted-foreground">tokens</span>
                            </p>
                        </div>
                    </div>

                    {/* CTA Button */}
                    <Button
                        asChild
                        className="w-full bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white border-0 shadow-lg shadow-amber-900/20"
                        size="lg"
                    >
                        <Link href="/pricing" className="flex items-center justify-center gap-2">
                            <Sparkles className="h-4 w-4" />
                            <span>Upgrade Plan</span>
                            <ArrowUpRight className="h-4 w-4" />
                        </Link>
                    </Button>

                    <p className="text-center text-xs text-muted-foreground mt-3">
                        Get more tokens instantly to continue building
                    </p>
                </div>
            </div>
        </div>
    );
}
