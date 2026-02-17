"use client";

import { Coins, Calendar, AlertCircle, CheckCircle2, Loader2, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatTokens, formatPrice, usePendingUpgrade, useIsPollingForUpgrade } from "@/stores/billing-store";
import type { Subscription } from "@/lib/billing-api";
import { cancelSubscription, reactivateSubscription, cancelPendingDowngrade } from "@/lib/billing-api";
import { toast } from "sonner";
import { useState } from "react";
import Link from "next/link";
import { Clock } from "lucide-react";

interface BillingStatusProps {
    tokenBalance: number | null;
    subscription: Subscription | null;
    pendingPlanName?: string | null;
    className?: string;
    onUpdate?: () => void;
}

export function BillingStatus({
    tokenBalance,
    subscription,
    pendingPlanName,
    className,
    onUpdate,
}: BillingStatusProps) {
    const [isLoading, setIsLoading] = useState(false);
    const pendingUpgrade = usePendingUpgrade();
    const isPollingForUpgrade = useIsPollingForUpgrade();

    const handleCancelDowngrade = async () => {
        if (!subscription) return;

        setIsLoading(true);
        try {
            await cancelPendingDowngrade(subscription.id);
            toast.success("Scheduled plan change cancelled. Your current plan will continue.");
            onUpdate?.();
        } catch (error) {
            toast.error("Failed to cancel scheduled plan change");
        } finally {
            setIsLoading(false);
        }
    };

    const handleCancel = async () => {
        if (!subscription) return;

        if (!confirm("Are you sure you want to cancel your subscription? You'll keep access until the end of your billing period.")) {
            return;
        }

        setIsLoading(true);
        try {
            await cancelSubscription(subscription.id);
            toast.success("Subscription cancelled. You'll keep access until the billing period ends.");
            onUpdate?.();
        } catch (error) {
            toast.error("Failed to cancel subscription");
        } finally {
            setIsLoading(false);
        }
    };

    const handleReactivate = async () => {
        if (!subscription) return;

        setIsLoading(true);
        try {
            await reactivateSubscription(subscription.id);
            toast.success("Subscription reactivated!");
            onUpdate?.();
        } catch (error) {
            toast.error("Failed to reactivate subscription");
        } finally {
            setIsLoading(false);
        }
    };

    const formatDate = (dateString: string | null) => {
        if (!dateString) return "N/A";
        return new Date(dateString).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
        });
    };

    return (
        <Card className={cn("", className)}>
            <CardHeader>
                <CardTitle>Current Billing</CardTitle>
                <CardDescription>
                    Your token balance and subscription status
                </CardDescription>
            </CardHeader>

            <CardContent className="space-y-6">
                {/* Token Balance */}
                <div className="flex items-center justify-between p-4 rounded-lg bg-muted/50">
                    <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                            <Coins className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                            <p className="text-sm text-muted-foreground">Token Balance</p>
                            <p className="text-2xl font-bold">
                                {tokenBalance !== null
                                    ? formatTokens(tokenBalance)
                                    : "Loading..."}
                            </p>
                        </div>
                    </div>
                    <Button variant="outline" size="sm" asChild>
                        <Link href="/pricing#topup">Add Tokens</Link>
                    </Button>
                </div>

                {/* Subscription Status */}
                {subscription ? (
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <CheckCircle2 className="h-4 w-4 text-green-500" />
                                <span className="font-medium">{subscription.plan.name}</span>
                                <Badge
                                    variant={
                                        subscription.status === "active" ? "default" : "secondary"
                                    }
                                >
                                    {subscription.status}
                                </Badge>
                            </div>
                            <p className="text-lg font-semibold">
                                {formatPrice(subscription.plan.priceInCents)}/
                                {subscription.plan.interval === "monthly" ? "mo" : "yr"}
                            </p>
                        </div>

                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            <Calendar className="h-4 w-4" />
                            <span>
                                {subscription.cancelAtPeriodEnd
                                    ? `Cancels on ${formatDate(subscription.currentPeriodEnd)}`
                                    : `Renews on ${formatDate(subscription.nextBillingDate)}`}
                            </span>
                        </div>

                        {/* Pending Upgrade Indicator */}
                        {isPollingForUpgrade && pendingUpgrade && (
                            <div className="flex items-center gap-3 p-3 rounded-lg bg-primary/5 border border-primary/30 animate-pulse">
                                <Loader2 className="h-4 w-4 text-primary animate-spin shrink-0" />
                                <div className="flex-1 min-w-0">
                                    <p className="text-sm font-medium">
                                        Upgrading to {pendingUpgrade.toPlanName}...
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                        <Zap className="inline h-3 w-3 mr-1" />
                                        +{formatTokens(pendingUpgrade.expectedTokens)} tokens will be credited
                                    </p>
                                </div>
                            </div>
                        )}

                        {/* Pending Downgrade Alert */}
                        {subscription.pendingPlanId && pendingPlanName && subscription.planChangeType === "downgrade" && (
                            <div className="flex items-center gap-2 p-3 rounded-lg bg-blue-500/10 text-blue-700 dark:text-blue-400">
                                <Clock className="h-4 w-4 shrink-0" />
                                <span className="text-sm">
                                    Switching to <strong>{pendingPlanName}</strong> on{" "}
                                    {formatDate(subscription.currentPeriodEnd)}
                                </span>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="ml-auto shrink-0"
                                    onClick={handleCancelDowngrade}
                                    disabled={isLoading}
                                >
                                    Cancel Change
                                </Button>
                            </div>
                        )}

                        {/* Cancellation Alert (only show if not a pending change) */}
                        {subscription.cancelAtPeriodEnd && !subscription.pendingPlanId ? (
                            <div className="flex items-center gap-2 p-3 rounded-lg bg-yellow-500/10 text-yellow-700 dark:text-yellow-400">
                                <AlertCircle className="h-4 w-4" />
                                <span className="text-sm">
                                    Your subscription will end on{" "}
                                    {formatDate(subscription.currentPeriodEnd)}
                                </span>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="ml-auto"
                                    onClick={handleReactivate}
                                    disabled={isLoading}
                                >
                                    Reactivate
                                </Button>
                            </div>
                        ) : !subscription.pendingPlanId && !isPollingForUpgrade ? (
                            <div className="flex gap-2">
                                <Button variant="outline" size="sm" asChild>
                                    <Link href="/pricing">Change Plan</Link>
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={handleCancel}
                                    disabled={isLoading}
                                    className="text-destructive hover:text-destructive"
                                >
                                    Cancel Subscription
                                </Button>
                            </div>
                        ) : null}
                    </div>
                ) : (
                    <div className="flex items-center justify-between p-4 rounded-lg border border-dashed">
                        <div>
                            <p className="font-medium">No Active Subscription</p>
                            <p className="text-sm text-muted-foreground">
                                Subscribe to get monthly token allocations
                            </p>
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
