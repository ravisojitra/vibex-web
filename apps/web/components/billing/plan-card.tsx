"use client";

import { Check, Sparkles, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { Plan } from "@/lib/billing-api";
import { formatTokens, usePendingUpgrade, useIsPollingForUpgrade } from "@/stores/billing-store";

interface PlanCardProps {
    plan: Plan;
    currentPlan?: Plan | null;
    isCurrentPlan: boolean;
    isPendingPlan?: boolean;
    hasActiveSubscription: boolean;
    onSelect: (planId: string) => void;
    isLoading?: boolean;
}

export function PlanCard({
    plan,
    currentPlan,
    isCurrentPlan,
    isPendingPlan,
    hasActiveSubscription,
    onSelect,
    isLoading,
}: PlanCardProps) {
    const pendingUpgrade = usePendingUpgrade();
    const isPollingForUpgrade = useIsPollingForUpgrade();

    const priceDisplay = (plan.priceInCents / 100).toFixed(0);
    const intervalLabel = plan.interval === "monthly" ? "mo" : "yr";

    // Check if this plan is being upgraded to
    const isUpgradingToThisPlan = isPollingForUpgrade && pendingUpgrade?.toPlanId === plan.id;

    // Determine if this would be an upgrade or downgrade
    const isUpgrade = currentPlan ? (() => {
        if (currentPlan.interval === plan.interval) {
            return plan.creditsIncluded > currentPlan.creditsIncluded;
        }
        return plan.interval === "yearly";
    })() : false;

    const buttonLabel = isUpgradingToThisPlan
        ? "Upgrading..."
        : isCurrentPlan
            ? "Current Plan"
            : isPendingPlan
                ? "Scheduled"
                : hasActiveSubscription
                    ? isUpgrade
                        ? "Upgrade"
                        : "Downgrade"
                    : "Subscribe";

    return (
        <Card
            className={cn(
                "relative flex flex-col",
                plan.isPopular && "border-primary shadow-lg",
                isCurrentPlan && "bg-primary/5",
                isPendingPlan && "border-blue-500 bg-blue-500/5",
                isUpgradingToThisPlan && "border-primary bg-primary/5 ring-2 ring-primary/20"
            )}
        >
            {isUpgradingToThisPlan && (
                <Badge
                    className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 bg-primary"
                    variant="default"
                >
                    <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                    Upgrading
                </Badge>
            )}
            {!isUpgradingToThisPlan && plan.isPopular && (
                <Badge
                    className="absolute -top-3 left-1/2 -translate-x-1/2 px-3"
                    variant="default"
                >
                    <Sparkles className="h-3 w-3 mr-1" />
                    Most Popular
                </Badge>
            )}

            <CardHeader className="pb-4">
                <CardTitle className="text-xl">{plan.name}</CardTitle>
                {plan.description && (
                    <CardDescription>{plan.description}</CardDescription>
                )}
            </CardHeader>

            <CardContent className="flex-1 space-y-6">
                {/* Price */}
                <div>
                    <span className="text-4xl font-bold">${priceDisplay}</span>
                    <span className="text-muted-foreground ml-1">/{intervalLabel}</span>
                </div>

                {/* Tokens */}
                <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/50">
                    <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                        <span className="text-primary text-lg">⚡</span>
                    </div>
                    <div>
                        <p className="font-semibold">
                            {formatTokens(plan.creditsIncluded)} tokens
                        </p>
                        <p className="text-xs text-muted-foreground">per {plan.interval === "monthly" ? "month" : "year"}</p>
                    </div>
                </div>

                {/* Features */}
                {plan.features && plan.features.length > 0 && (
                    <ul className="space-y-2">
                        {plan.features.map((feature, index) => (
                            <li key={index} className="flex items-start gap-2">
                                <Check className="h-4 w-4 text-green-500 mt-0.5 shrink-0" />
                                <span className="text-sm">{feature}</span>
                            </li>
                        ))}
                    </ul>
                )}
            </CardContent>

            <CardFooter className="pt-4">
                <Button
                    className="w-full"
                    variant={
                        isCurrentPlan || isPendingPlan || isUpgradingToThisPlan
                            ? "outline"
                            : plan.isPopular
                                ? "default"
                                : "outline"
                    }
                    disabled={isCurrentPlan || isPendingPlan || isLoading || isUpgradingToThisPlan}
                    onClick={() => onSelect(plan.id)}
                >
                    {isLoading ? (
                        <>
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            Processing...
                        </>
                    ) : isUpgradingToThisPlan ? (
                        <>
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            Upgrading...
                        </>
                    ) : (
                        buttonLabel
                    )}
                </Button>
            </CardFooter>
        </Card>
    );
}
