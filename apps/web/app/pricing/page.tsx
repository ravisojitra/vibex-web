"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PlanCard, TopupSection, BillingStatus, PlanChangeModal } from "@/components/billing";
import {
    useBillingStore,
    useTokenBalance,
    useSubscription,
} from "@/stores/billing-store";
import {
    getPlans,
    createSubscriptionCheckout,
    changePlan,
    getBillingDetails,
    type Plan,
    type PlansResponse,
    type BillingAddress,
} from "@/lib/billing-api";
import { toast } from "sonner";
import { BillingDetailsModal } from "@/components/billing/billing-detail-modal";
import { getSession } from "@/lib/auth-client";

export default function PricingPage() {
    const searchParams = useSearchParams();
    const [plans, setPlans] = useState<PlansResponse | null>(null);
    const [interval, setInterval] = useState<"monthly" | "yearly">("monthly");
    const [loadingPlanId, setLoadingPlanId] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    // Billing details state
    const [billingAddress, setBillingAddress] = useState<BillingAddress | null>(null);
    const [showBillingModal, setShowBillingModal] = useState(false);
    const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);

    // Plan change modal state
    const [showPlanChangeModal, setShowPlanChangeModal] = useState(false);
    const [planChangeTarget, setPlanChangeTarget] = useState<Plan | null>(null);

    const tokenBalance = useTokenBalance();
    const subscription = useSubscription();
    const fetchBillingStatus = useBillingStore((s) => s.fetchBillingStatus);
    const startPollingForUpgrade = useBillingStore((s) => s.startPollingForUpgrade);

    // Handle success callback from checkout
    useEffect(() => {
        const success = searchParams.get("success");
        if (success === "true") {
            toast.success("Payment successful! Your tokens have been credited.");
            // Clean up URL
            window.history.replaceState({}, "", "/pricing");
        }
    }, [searchParams]);

    // Fetch plans, billing status, and billing details on mount
    useEffect(() => {
        const loadData = async () => {
            setIsLoading(true);
            try {
                const session = await getSession()
                const [plansData, billingDetailsData] = await Promise.all([
                    getPlans(),
                    getBillingDetails(),
                    fetchBillingStatus(),
                ]);
                setPlans(plansData);
                setBillingAddress(billingDetailsData.billingAddress);
            } catch (error) {
                console.error("Failed to load pricing data:", error);
                toast.error("Failed to load pricing data");
            } finally {
                setIsLoading(false);
            }
        };

        loadData();
    }, [fetchBillingStatus]);

    const displayedPlans = interval === "monthly" ? plans?.monthly : plans?.yearly;
    const allPlans = [...(plans?.monthly || []), ...(plans?.yearly || [])];
    const currentPlanId = subscription?.planId;

    // Get pending plan name for display
    const getPendingPlanName = () => {
        if (!subscription?.pendingPlanId) return null;
        const pendingPlan = allPlans.find((p) => p.id === subscription.pendingPlanId);
        return pendingPlan?.name || null;
    };

    const handlePlanSelect = async (planId: string) => {
        // Find the selected plan
        const plan = displayedPlans?.find((p) => p.id === planId);
        if (!plan) return;

        if (subscription) {
            // User has subscription - show plan change confirmation modal
            setPlanChangeTarget(plan);
            setShowPlanChangeModal(true);
        } else {
            // No subscription - check billing details first
            if (!billingAddress) {
                // Show billing details modal
                setSelectedPlan(plan);
                setShowBillingModal(true);
            } else {
                // Has billing details - proceed directly to checkout
                await proceedToCheckout(planId);
            }
        }
    };

    const handlePlanChangeConfirm = async () => {
        if (!subscription || !planChangeTarget) return;

        setLoadingPlanId(planChangeTarget.id);
        try {
            const result = await changePlan(subscription.id, planChangeTarget.id);

            if (result.type === "upgrade") {
                // For upgrades, tokens are credited via webhook - start polling
                const expectedTokens = result.estimatedTokenAdjustment || 0;

                if (result.pendingPayment) {
                    // Show optimistic message
                    toast.success(
                        `Upgrading to ${planChangeTarget.name}... Your tokens will be credited shortly.`,
                        { duration: 5000 }
                    );

                    // Start polling for upgrade completion
                    startPollingForUpgrade(
                        {
                            fromPlanId: subscription.planId,
                            toPlanId: planChangeTarget.id,
                            toPlanName: planChangeTarget.name,
                            expectedTokens,
                            initiatedAt: Date.now(),
                        },
                        (result) => {
                            if (result === "success") {
                                toast.success(
                                    `Upgrade complete! ${expectedTokens ? `+${expectedTokens.toLocaleString()} tokens credited.` : ""}`,
                                    { duration: 5000 }
                                );
                            } else if (result === "failed") {
                                // Payment failed
                                toast.error(
                                    "Upgrade failed. Your payment could not be processed. Please try again or contact support.",
                                    { duration: 8000 }
                                );
                            } else {
                                // Timeout - tokens may still be processing
                                toast.info(
                                    "Your upgrade is being processed. Tokens will appear shortly.",
                                    { duration: 8000 }
                                );
                            }
                            // Refresh to get latest state
                            fetchBillingStatus({ force: true });
                        }
                    );
                } else {
                    // Immediate completion (rare case)
                    toast.success(
                        `Upgraded to ${planChangeTarget.name}! ${expectedTokens ? `+${expectedTokens.toLocaleString()} tokens credited.` : ""}`
                    );
                    fetchBillingStatus({ force: true });
                }
            } else {
                // Downgrade - scheduled for period end
                const scheduledDate = result.scheduledFor
                    ? new Date(result.scheduledFor).toLocaleDateString()
                    : "the end of your billing period";
                toast.success(
                    `Plan change scheduled. You'll switch to ${planChangeTarget.name} on ${scheduledDate}.`
                );
                fetchBillingStatus({ force: true });
            }

            setShowPlanChangeModal(false);
            setPlanChangeTarget(null);
        } catch (error) {
            console.error("Plan change error:", error);
            toast.error("Failed to change plan");
        } finally {
            setLoadingPlanId(null);
        }
    };

    const handlePlanChangeModalClose = () => {
        setShowPlanChangeModal(false);
        setPlanChangeTarget(null);
    };

    const proceedToCheckout = async (planId: string) => {
        setLoadingPlanId(planId);
        try {
            const response = await createSubscriptionCheckout(planId, billingAddress);
            window.location.href = response.checkoutUrl;
        } catch (error: any) {
            console.error("Checkout error:", error);
            const message = error?.message || "Failed to create checkout session";
            toast.error(message);
        } finally {
            setLoadingPlanId(null);
        }
    };

    const handleBillingModalSuccess = (savedAddress: BillingAddress) => {
        setBillingAddress(savedAddress);
    };

    const handleBillingModalClose = () => {
        setShowBillingModal(false);
        setSelectedPlan(null);
    };

    if (isLoading) {
        return (
            <div className="container max-w-6xl mx-auto  py-12 flex items-center justify-center min-h-[60vh]">
                <div className="text-center">
                    <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent mx-auto" />
                    <p className="text-muted-foreground mt-4">Loading pricing...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="container max-w-6xl mx-auto  py-12 space-y-12">
            {/* Header */}
            <div className="text-center space-y-4">
                <h1 className="text-4xl font-bold">Choose Your Plan</h1>
                <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
                    Start with free tokens, upgrade anytime. Tokens never expire and roll
                    over between billing periods.
                </p>
            </div>

            {/* Current Billing Status */}
            <BillingStatus
                tokenBalance={tokenBalance}
                subscription={subscription}
                pendingPlanName={getPendingPlanName()}
                onUpdate={fetchBillingStatus}
            />

            {/* Monthly/Yearly Toggle */}
            <div className="flex justify-center">
                <div className="inline-flex items-center rounded-lg border p-1 bg-muted">
                    <Button
                        variant={interval === "monthly" ? "default" : "ghost"}
                        size="sm"
                        onClick={() => setInterval("monthly")}
                        className="rounded-md"
                    >
                        Monthly
                    </Button>
                    <Button
                        variant={interval === "yearly" ? "default" : "ghost"}
                        size="sm"
                        onClick={() => setInterval("yearly")}
                        className="rounded-md"
                    >
                        Yearly
                        <span className="ml-2 text-xs bg-green-500/20 text-green-600 px-1.5 py-0.5 rounded">
                            Save 17%
                        </span>
                    </Button>
                </div>
            </div>

            {/* Plan Cards */}
            {displayedPlans && displayedPlans.length > 0 ? (
                <div
                    className={cn(
                        "grid gap-6",
                        displayedPlans.length === 1 && "md:grid-cols-1 max-w-md mx-auto",
                        displayedPlans.length === 2 && "md:grid-cols-2 max-w-2xl mx-auto",
                        displayedPlans.length >= 3 && "md:grid-cols-3"
                    )}
                >
                    {displayedPlans.map((plan) => (
                        <PlanCard
                            key={plan.id}
                            plan={plan}
                            currentPlan={subscription?.plan}
                            isCurrentPlan={plan.id === currentPlanId}
                            isPendingPlan={plan.id === subscription?.pendingPlanId}
                            hasActiveSubscription={!!subscription}
                            onSelect={handlePlanSelect}
                            isLoading={loadingPlanId === plan.id}
                        />
                    ))}
                </div>
            ) : (
                <div className="text-center py-12 text-muted-foreground">
                    <p>No plans available at the moment.</p>
                </div>
            )}

            {/* Top-up Section */}
            <div id="topup">
                <TopupSection className="max-w-2xl mx-auto" setBillingAddress={setBillingAddress} billingAddress={billingAddress} />
            </div>

            {/* FAQ or additional info */}
            <div className="text-center text-sm text-muted-foreground space-y-2">
                <p>
                    All plans include unlimited token rollover. Tokens never expire.
                </p>
                <p>
                    You can cancel anytime and keep your remaining tokens forever.
                </p>
            </div>

            {/* Billing Details Modal */}
            <BillingDetailsModal
                open={showBillingModal}
                onClose={handleBillingModalClose}
                selectedPlan={selectedPlan}
                existingAddress={billingAddress}
                onSuccess={handleBillingModalSuccess}
            />

            {/* Plan Change Confirmation Modal */}
            {subscription && planChangeTarget && (
                <PlanChangeModal
                    open={showPlanChangeModal}
                    onClose={handlePlanChangeModalClose}
                    currentPlan={subscription.plan}
                    newPlan={planChangeTarget}
                    subscription={subscription}
                    onConfirm={handlePlanChangeConfirm}
                />
            )}
        </div>
    );
}
