import { fetcher } from "./callApi";
import { authClient } from "./auth-client";

// ============================================
// TYPES
// ============================================

export interface Plan {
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

export interface Subscription {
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

export interface BillingStatusResponse {
    tokenBalance: number;
    subscription: Subscription | null;
    canPurchaseTopup: boolean;
    isLowBalance: boolean;
}

export interface PlansResponse {
    monthly: Plan[];
    yearly: Plan[];
}

export interface Transaction {
    id: string;
    userId: string;
    subscriptionId: string | null;
    type: "subscription" | "topup" | "plan_change" | "usage" | "bonus" | "adjustment";
    status: "pending" | "succeeded" | "failed" | "cancelled";
    amountInCents: number;
    currency: string;
    creditsGranted: number;
    tokensChanged: number;
    balanceBefore: number | null;
    balanceAfter: number | null;
    dodoPaymentId: string | null;
    dodoCheckoutSessionId: string | null;
    description: string | null;
    createdAt: string;
}

export interface ChangePlanResponse {
    success: boolean;
    type: "upgrade" | "downgrade";
    message: string;
    effectiveImmediately?: boolean;
    // For upgrades - tokens are pending webhook confirmation
    pendingPayment?: boolean; // True if waiting for webhook to credit tokens
    estimatedTokenAdjustment?: number;
    estimatedCharge?: number;
    newPlan?: {
        id: string;
        name: string;
        priceInCents: number;
        creditsIncluded: number;
    };
    // For downgrades
    scheduledFor?: string | null;
    pendingPlan?: {
        id: string;
        name: string;
    };
    tokenAdjustment?: number;
}

export interface TransactionsResponse {
    transactions: Transaction[];
    total: number;
    hasMore: boolean;
}

export interface CheckoutResponse {
    checkoutUrl: string;
    sessionId: string;
}

export interface TopupCheckoutResponse extends CheckoutResponse {
    amountInCents: number;
    tokensAmount: number;
}

export interface BillingAddress {
    street: string;
    city: string;
    state: string;
    zipcode: string;
    country: string;
}

export interface BillingDetailsResponse {
    hasBillingDetails: boolean;
    billingAddress: BillingAddress | null;
}

// ============================================
// LOCAL API FUNCTIONS (Token-specific operations)
// ============================================

/**
 * Get all active plans grouped by interval
 */
export async function getPlans(): Promise<PlansResponse> {
    return fetcher("/billing/plans");
}

/**
 * Get transaction history
 */
export async function getTransactions(options?: {
    limit?: number;
    offset?: number;
    type?: "subscription" | "topup" | "plan_change";
}): Promise<TransactionsResponse> {
    const params = new URLSearchParams();
    if (options?.limit) params.set("limit", options.limit.toString());
    if (options?.offset) params.set("offset", options.offset.toString());
    if (options?.type) params.set("type", options.type);

    const query = params.toString();
    return fetcher(`/billing/transactions${query ? `?${query}` : ""}`);
}

/**
 * Get user's billing address
 */
export async function getBillingDetails(): Promise<BillingDetailsResponse> {
    return fetcher("/billing/billing-details");
}

/**
 * Save user's billing address
 */
export async function saveBillingDetails(
    address: BillingAddress
): Promise<{ success: boolean; billingAddress: BillingAddress }> {
    return fetcher("/billing/billing-details", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(address),
    });
}

/**
 * Calculate top-up price
 */
export async function calculateTopupPrice(
    tokens: number
): Promise<{ tokens: number; amountInCents: number; amountDisplay: string; rate: string }> {
    return fetcher(`/billing/topup-price?tokens=${tokens}`);
}

// ============================================
// DODO PAYMENTS ADAPTER FUNCTIONS
// ============================================

/**
 * Create a subscription checkout session via Better Auth adapter
 * @param planId - The plan UUID (used as slug in the adapter)
 */
export async function createSubscriptionCheckout(planId: string, billingAddress: BillingAddress | null): Promise<CheckoutResponse> {
    const { data, error } = await authClient.dodopayments.checkoutSession({
        slug: planId,
        referenceId: `sub_${Date.now()}`,
        ...billingAddress ? { billing_address: billingAddress } : {},
    });

    if (error) {
        throw new Error(error.message || "Failed to create checkout session");
    }

    return {
        checkoutUrl: data.url,
        sessionId: `session_${Date.now()}`, // Session ID generated locally for tracking
    };
}

/**
 * Create a top-up checkout session via Better Auth adapter
 * @param tokensAmount - Number of tokens to purchase (minimum 1000)
 * @param billingAddress - Optional billing address for the checkout
 */
export async function createTopupCheckout(tokensAmount: number, billingAddress?: BillingAddress | null): Promise<TopupCheckoutResponse> {
    if (tokensAmount < 1000) {
        throw new Error("Minimum top-up is 1,000 tokens");
    }

    // Calculate quantity (1 unit = 1,000 tokens = $3)
    const quantity = Math.ceil(tokensAmount / 1000);
    const topupProductId = process.env.NEXT_PUBLIC_DODO_TOPUP_PRODUCT_ID;

    if (!topupProductId) {
        throw new Error("Top-up product not configured");
    }

    const { data, error } = await authClient.dodopayments.checkoutSession({
        product_cart: [{
            product_id: topupProductId,
            quantity,
        }],
        referenceId: `topup_${Date.now()}`,
        ...billingAddress ? { billing_address: billingAddress } : {},
    });

    if (error) {
        throw new Error(error.message || "Failed to create top-up checkout");
    }

    return {
        checkoutUrl: data.url,
        sessionId: `topup_${Date.now()}`, // Session ID generated locally for tracking
        tokensAmount: quantity * 1000,
        amountInCents: quantity * 300, // $3 per 1K tokens
    };
}

/**
 * Get customer portal URL via Better Auth adapter
 */
export async function getCustomerPortalUrl(): Promise<{ url: string }> {
    const { data, error } = await authClient.dodopayments.customer.portal();

    if (error) {
        throw new Error(error.message || "Failed to get customer portal");
    }

    return { url: data.url };
}

/**
 * Cancel a subscription
 */
export async function cancelSubscription(
    subscriptionId: string,
    options?: { reason?: string; immediate?: boolean }
): Promise<{ success: boolean; message: string }> {
    return fetcher("/billing/subscription/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            subscriptionId,
            ...options,
        }),
    });
}

/**
 * Reactivate a cancelled subscription
 */
export async function reactivateSubscription(
    subscriptionId: string
): Promise<{ success: boolean; message: string }> {
    return fetcher("/billing/subscription/reactivate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscriptionId }),
    });
}

/**
 * Change subscription plan (upgrade/downgrade)
 * Returns different response based on whether it's an upgrade or downgrade
 */
export async function changePlan(
    subscriptionId: string,
    newPlanId: string
): Promise<ChangePlanResponse> {
    return fetcher("/billing/subscription/change-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            subscriptionId,
            newPlanId,
        }),
    });
}

/**
 * Cancel a pending downgrade
 */
export async function cancelPendingDowngrade(
    subscriptionId: string
): Promise<{ success: boolean; message: string }> {
    return fetcher("/billing/subscription/cancel-downgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscriptionId }),
    });
}
