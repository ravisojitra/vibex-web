"use client";

import { create } from "zustand";
import { fetcher } from "@/lib/callApi";

// Types
interface Plan {
    id: string;
    name: string;
    description: string | null;
    priceInCents: number;
    currency: string;
    interval: "monthly" | "yearly";
    creditsIncluded: number;
    dodoProductId: string;
    features: string[] | null;
    isActive: boolean;
    isPopular: boolean;
    displayOrder: number | null;
}

interface Subscription {
    id: string;
    userId: string;
    planId: string;
    dodoSubscriptionId: string;
    status: "active" | "cancelled" | "expired" | "on_hold" | "pending";
    currentPeriodStart: string | null;
    currentPeriodEnd: string | null;
    nextBillingDate: string | null;
    cancelAtPeriodEnd: boolean;
    cancelledAt: string | null;
    cancellationReason: string | null;
    pendingPlanId: string | null;
    planChangeType: "upgrade" | "downgrade" | null;
    plan: Plan;
}

// Pending upgrade tracking for optimistic UI
interface PendingUpgrade {
    fromPlanId: string;
    toPlanId: string;
    toPlanName: string;
    expectedTokens: number;
    initiatedAt: number;
}

interface BillingState {
    // State
    tokenBalance: number | null;
    subscription: Subscription | null;
    isLoading: boolean;
    error: string | null;
    lastFetched: number | null;

    // Pending upgrade state (for optimistic UI during webhook delay)
    pendingUpgrade: PendingUpgrade | null;
    isPollingForUpgrade: boolean;
    pollAttempts: number;

    // Actions
    fetchBillingStatus: (options?: { force?: boolean; silent?: boolean }) => Promise<void>;
    setTokenBalance: (balance: number) => void;
    decrementTokens: (amount: number) => void;
    clearError: () => void;
    reset: () => void;

    // Pending upgrade actions
    setPendingUpgrade: (upgrade: PendingUpgrade | null) => void;
    startPollingForUpgrade: (
        upgrade: PendingUpgrade,
        onComplete?: (result: "success" | "failed" | "timeout") => void
    ) => void;
    stopPollingForUpgrade: () => void;
}

// Constants
const LOW_TOKEN_THRESHOLD = 100000;
const CACHE_DURATION = 60000; // 1 minute cache

// Polling configuration for upgrade completion
const POLL_INTERVALS = [1000, 2000, 3000, 5000, 5000, 10000, 10000, 15000]; // Exponential backoff
const MAX_POLL_ATTEMPTS = POLL_INTERVALS.length;
const MAX_POLL_TIME = 60000; // 60 seconds max

// Store polling timeout reference
let pollingTimeoutId: ReturnType<typeof setTimeout> | null = null;

export const useBillingStore = create<BillingState>((set, get) => ({
    tokenBalance: null,
    subscription: null,
    isLoading: false,
    error: null,
    lastFetched: null,

    // Pending upgrade state
    pendingUpgrade: null,
    isPollingForUpgrade: false,
    pollAttempts: 0,

    fetchBillingStatus: async (options?: { force?: boolean; silent?: boolean }) => {
        const { lastFetched, isLoading } = get();
        const now = Date.now();

        // Skip if we fetched recently (unless forced)
        if (!options?.force && (isLoading || (lastFetched && now - lastFetched < CACHE_DURATION))) {
            return;
        }

        // Only set loading if not silent (for background polling)
        if (!options?.silent) {
            set({ isLoading: true, error: null });
        }

        try {
            const response = await fetcher("/billing/status");
            set({
                tokenBalance: response.tokenBalance,
                subscription: response.subscription,
                isLoading: false,
                lastFetched: now,
            });
        } catch (error) {
            console.error("[BillingStore] Failed to fetch billing status:", error);
            if (!options?.silent) {
                set({
                    error: "Failed to load billing status",
                    isLoading: false,
                });
            }
        }
    },

    setTokenBalance: (balance: number) => set({ tokenBalance: balance }),

    decrementTokens: (amount: number) =>
        set((state) => ({
            tokenBalance: Math.max(0, (state.tokenBalance ?? 0) - amount),
        })),

    clearError: () => set({ error: null }),

    reset: () => {
        // Clear any active polling
        if (pollingTimeoutId) {
            clearTimeout(pollingTimeoutId);
            pollingTimeoutId = null;
        }
        set({
            tokenBalance: null,
            subscription: null,
            isLoading: false,
            error: null,
            lastFetched: null,
            pendingUpgrade: null,
            isPollingForUpgrade: false,
            pollAttempts: 0,
        });
    },

    setPendingUpgrade: (upgrade: PendingUpgrade | null) => set({ pendingUpgrade: upgrade }),

    startPollingForUpgrade: (
        upgrade: PendingUpgrade,
        onComplete?: (result: "success" | "failed" | "timeout") => void
    ) => {
        // Clear any existing polling
        if (pollingTimeoutId) {
            clearTimeout(pollingTimeoutId);
            pollingTimeoutId = null;
        }

        set({
            pendingUpgrade: upgrade,
            isPollingForUpgrade: true,
            pollAttempts: 0,
        });

        const poll = async () => {
            const state = get();
            const { pollAttempts, pendingUpgrade } = state;

            // Check if we should stop polling
            if (!pendingUpgrade) {
                set({ isPollingForUpgrade: false, pollAttempts: 0 });
                return;
            }

            // Check timeout
            const elapsed = Date.now() - pendingUpgrade.initiatedAt;
            if (elapsed > MAX_POLL_TIME || pollAttempts >= MAX_POLL_ATTEMPTS) {
                console.log("[BillingStore] Polling timeout reached");
                set({ isPollingForUpgrade: false, pendingUpgrade: null, pollAttempts: 0 });
                onComplete?.("timeout");
                return;
            }

            // Fetch latest status (force refresh, silent to avoid loading state)
            await state.fetchBillingStatus({ force: true, silent: true });

            // Check if upgrade is complete or failed
            const newState = get();
            const subscription = newState.subscription;

            // SUCCESS: Upgrade is complete when planId matches the target plan
            // and no more planChangeType="upgrade" pending
            const isComplete =
                subscription?.planId === pendingUpgrade.toPlanId &&
                subscription?.planChangeType !== "upgrade";

            if (isComplete) {
                console.log("[BillingStore] Upgrade complete!");
                set({
                    pendingUpgrade: null,
                    isPollingForUpgrade: false,
                    pollAttempts: 0,
                });
                onComplete?.("success");
                return;
            }

            // FAILED: Payment failed if:
            // 1. planChangeType is null (cleared by webhook) AND
            // 2. planId is still the old plan (not upgraded) AND
            // 3. subscription status is "on_hold" OR no pendingPlanId
            const paymentFailed =
                subscription?.planId === pendingUpgrade.fromPlanId &&
                subscription?.planChangeType !== "upgrade" &&
                (subscription?.status === "on_hold" || !subscription?.pendingPlanId);

            // Also check if we're still on old plan but upgrade state was cleared
            // (indicates payment.failed webhook was processed)
            const upgradeAborted =
                subscription?.planId === pendingUpgrade.fromPlanId &&
                subscription?.planChangeType === null &&
                pollAttempts >= 2; // Give it a couple attempts to avoid race conditions

            if (paymentFailed || upgradeAborted) {
                console.log("[BillingStore] Upgrade failed - payment unsuccessful");
                set({
                    pendingUpgrade: null,
                    isPollingForUpgrade: false,
                    pollAttempts: 0,
                });
                onComplete?.("failed");
                return;
            }

            // Schedule next poll with exponential backoff
            const nextAttempt = pollAttempts + 1;
            const delay = POLL_INTERVALS[Math.min(nextAttempt, POLL_INTERVALS.length - 1)];

            console.log(`[BillingStore] Polling attempt ${nextAttempt}, next in ${delay}ms`);
            set({ pollAttempts: nextAttempt });

            pollingTimeoutId = setTimeout(poll, delay);
        };

        // Start first poll after a short delay
        pollingTimeoutId = setTimeout(poll, POLL_INTERVALS[0]);
    },

    stopPollingForUpgrade: () => {
        if (pollingTimeoutId) {
            clearTimeout(pollingTimeoutId);
            pollingTimeoutId = null;
        }
        set({
            isPollingForUpgrade: false,
            pollAttempts: 0,
        });
    },
}));

// Selector hooks for optimized subscriptions
export const useTokenBalance = () => useBillingStore((s) => s.tokenBalance);
export const useSubscription = () => useBillingStore((s) => s.subscription);
export const useBillingLoading = () => useBillingStore((s) => s.isLoading);
export const useBillingError = () => useBillingStore((s) => s.error);

// Pending upgrade selectors
export const usePendingUpgrade = () => useBillingStore((s) => s.pendingUpgrade);
export const useIsPollingForUpgrade = () => useBillingStore((s) => s.isPollingForUpgrade);

// Computed selectors
export const useIsTokensExhausted = () =>
    useBillingStore((s) => s.tokenBalance !== null && s.tokenBalance <= 0);

export const useIsTokensLow = () =>
    useBillingStore((s) => s.tokenBalance !== null && s.tokenBalance < LOW_TOKEN_THRESHOLD);

export const useHasActiveSubscription = () =>
    useBillingStore((s) => s.subscription?.status === "active");

export const useCurrentPlanName = () =>
    useBillingStore((s) => s.subscription?.plan?.name ?? null);

export const usePendingPlanId = () =>
    useBillingStore((s) => s.subscription?.pendingPlanId ?? null);

export const useHasPendingDowngrade = () =>
    useBillingStore((s) => !!s.subscription?.pendingPlanId && s.subscription?.planChangeType === "downgrade");

export const useHasPendingUpgrade = () =>
    useBillingStore((s) =>
        !!s.pendingUpgrade ||
        (!!s.subscription?.pendingPlanId && s.subscription?.planChangeType === "upgrade")
    );

// Utility functions
export function formatTokens(tokens: number): string {
    if (tokens >= 1_000_000) {
        return `${(tokens / 1_000_000).toFixed(1)}M`;
    }
    if (tokens >= 1_000) {
        return `${(tokens / 1_000).toFixed(1)}K`;
    }
    return tokens.toString();
}

export function formatPrice(cents: number): string {
    return `$${(cents / 100).toFixed(2)}`;
}
