"use client";

import { useState } from "react";
import { ArrowRight, ArrowDown, Calendar, Zap, AlertCircle } from "lucide-react";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatTokens, formatPrice } from "@/stores/billing-store";
import type { Plan, Subscription } from "@/lib/billing-api";

interface PlanChangeModalProps {
    open: boolean;
    onClose: () => void;
    currentPlan: Plan;
    newPlan: Plan;
    subscription: Subscription;
    onConfirm: () => Promise<void>;
}

export function PlanChangeModal({
    open,
    onClose,
    currentPlan,
    newPlan,
    subscription,
    onConfirm,
}: PlanChangeModalProps) {
    const [isLoading, setIsLoading] = useState(false);

    // Determine if this is an upgrade or downgrade
    const isUpgrade = (() => {
        // Same interval: compare token allocation
        if (currentPlan.interval === newPlan.interval) {
            return newPlan.creditsIncluded > currentPlan.creditsIncluded;
        }
        // Different interval: yearly is considered higher tier
        return newPlan.interval === "yearly";
    })();

    // Calculate proration estimates (client-side approximation)
    const calculateProration = () => {
        const now = new Date();
        const periodEnd = subscription.currentPeriodEnd
            ? new Date(subscription.currentPeriodEnd)
            : now;

        const daysRemaining = Math.max(0, Math.ceil((periodEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
        const netCharge = Math.max(0, newPlan.priceInCents - currentPlan.priceInCents);
        const tokenAdjustment = newPlan.creditsIncluded - currentPlan.creditsIncluded

        return {
            daysRemaining,
            netCharge,
            tokenAdjustment,
            scheduledFor: periodEnd,
        };
    };

    const proration = calculateProration();

    const handleConfirm = async () => {
        setIsLoading(true);
        try {
            await onConfirm();
        } finally {
            setIsLoading(false);
        }
    };

    const formatDate = (date: Date) => {
        return date.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
        });
    };

    return (
        <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
            <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        {isUpgrade ? (
                            <>
                                <ArrowRight className="h-5 w-5 text-green-500" />
                                Upgrade Plan
                            </>
                        ) : (
                            <>
                                <ArrowDown className="h-5 w-5 text-amber-500" />
                                Downgrade Plan
                            </>
                        )}
                    </DialogTitle>
                    <DialogDescription>
                        {isUpgrade
                            ? "Your upgrade will take effect immediately."
                            : "Your plan will change at the end of your current billing period."}
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-6 py-4">
                    {/* Plan Comparison */}
                    <div className="grid grid-cols-2 gap-4">
                        {/* Current Plan */}
                        <div className="p-4 rounded-lg border bg-muted/30">
                            <p className="text-sm text-muted-foreground mb-1">Current Plan</p>
                            <p className="font-semibold text-lg">{currentPlan.name}</p>
                            <p className="text-sm text-muted-foreground">
                                {formatPrice(currentPlan.priceInCents)}/
                                {currentPlan.interval === "monthly" ? "mo" : "yr"}
                            </p>
                            <div className="flex items-center gap-1 mt-2 text-sm">
                                <Zap className="h-3 w-3" />
                                {formatTokens(currentPlan.creditsIncluded)} tokens
                            </div>
                        </div>

                        {/* New Plan */}
                        <div className="p-4 rounded-lg border border-primary bg-primary/5">
                            <p className="text-sm text-muted-foreground mb-1">New Plan</p>
                            <p className="font-semibold text-lg">{newPlan.name}</p>
                            <p className="text-sm text-muted-foreground">
                                {formatPrice(newPlan.priceInCents)}/
                                {newPlan.interval === "monthly" ? "mo" : "yr"}
                            </p>
                            <div className="flex items-center gap-1 mt-2 text-sm">
                                <Zap className="h-3 w-3" />
                                {formatTokens(newPlan.creditsIncluded)} tokens
                            </div>
                        </div>
                    </div>

                    {/* Proration Details */}
                    <div className="space-y-3 p-4 rounded-lg bg-muted/50">
                        {isUpgrade ? (
                            <>
                                <div className="flex justify-between items-center">
                                    <span className="text-sm">Days remaining in period</span>
                                    <span className="font-medium">{proration.daysRemaining} days</span>
                                </div>
                                {proration.tokenAdjustment > 0 && (
                                    <div className="flex justify-between items-center">
                                        <span className="text-sm">Additional tokens (immediate)</span>
                                        <Badge variant="secondary" className="text-green-600">
                                            +{formatTokens(proration.tokenAdjustment)}
                                        </Badge>
                                    </div>
                                )}
                                <div className="flex justify-between items-center pt-2 border-t">
                                    <span className="text-sm font-medium">Prorated charge today</span>
                                    <span className="font-semibold">{formatPrice(proration.netCharge)}</span>
                                </div>
                            </>
                        ) : (
                            <>
                                <div className="flex items-start gap-2">
                                    <Calendar className="h-4 w-4 mt-0.5 text-amber-500" />
                                    <div>
                                        <p className="text-sm font-medium">Scheduled for {formatDate(proration.scheduledFor)}</p>
                                        <p className="text-xs text-muted-foreground">
                                            You&apos;ll keep your current plan benefits until then
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-start gap-2 mt-3">
                                    <AlertCircle className="h-4 w-4 mt-0.5 text-muted-foreground" />
                                    <p className="text-xs text-muted-foreground">
                                        Your existing tokens will carry over. Tokens never expire.
                                    </p>
                                </div>
                            </>
                        )}
                    </div>
                </div>

                <DialogFooter className="gap-2">
                    <Button variant="outline" onClick={onClose} disabled={isLoading}>
                        Cancel
                    </Button>
                    <Button
                        onClick={handleConfirm}
                        disabled={isLoading}
                        variant={isUpgrade ? "default" : "secondary"}
                    >
                        {isLoading ? "Processing..." : isUpgrade ? "Confirm Upgrade" : "Schedule Downgrade"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
