import type { Context } from "hono";
import { BillingService } from "./services/billing.service";
import { TokenService } from "./services/token.service";
import { APIError } from "@/lib/errors";
import { db } from "@/lib/db";
import { userConfig, type BillingAddress } from "@/lib/schema";
import { eq } from "drizzle-orm";
import { dodoClient } from "@/lib/auth";

/**
 * Get all active plans grouped by interval
 * GET /billing/plans
 */
export async function getPlans(ctx: Context) {
    const plans = await BillingService.getPlans();
    return ctx.json(plans);
}

/**
 * Get user's complete billing status
 * GET /billing/status
 */
export async function getBillingStatus(ctx: Context) {
    const user = ctx.get("user");
    const status = await BillingService.getBillingStatus(user.id);
    return ctx.json(status);
}

/**
 * Get user's transaction history
 * GET /billing/transactions
 */
export async function getTransactions(ctx: Context) {
    const user = ctx.get("user");
    const { limit, offset, type } = ctx.req.query();

    const transactions = await BillingService.getTransactions(user.id, {
        limit: limit ? parseInt(limit) : undefined,
        offset: offset ? parseInt(offset) : undefined,
        type: type as any,
    });

    return ctx.json(transactions);
}

/**
 * Cancel subscription
 * POST /billing/subscription/cancel
 */
export async function cancelSubscription(ctx: Context) {
    const user = ctx.get("user");
    const body = await ctx.req.json();
    const { subscriptionId, reason, immediate } = body;

    // Get subscription
    const subscription = await BillingService.getActiveSubscription(user.id);
    if (!subscription || subscription.id !== subscriptionId) {
        throw new APIError("not_found:api", "Subscription not found");
    }

    // Cancel in Dodo
    if (immediate) {
        await dodoClient.subscriptions.update(subscription.dodoSubscriptionId, {
            status: "cancelled",
        });
    } else {
        await dodoClient.subscriptions.update(subscription.dodoSubscriptionId, {
            cancel_at_next_billing_date: true,
        });
    }

    // Update local record
    await BillingService.updateSubscriptionStatus(
        subscription.dodoSubscriptionId,
        immediate ? "cancelled" : "active",
        {
            cancelAtPeriodEnd: !immediate,
            cancellationReason: reason,
            cancelledAt: immediate ? new Date() : undefined,
        }
    );

    return ctx.json({
        success: true,
        message: immediate
            ? "Subscription cancelled immediately"
            : "Subscription will be cancelled at the end of the billing period",
    });
}

/**
 * Reactivate cancelled subscription
 * POST /billing/subscription/reactivate
 */
export async function reactivateSubscription(ctx: Context) {
    const user = ctx.get("user");
    const body = await ctx.req.json();
    const { subscriptionId } = body;

    // Get subscription
    const subscription = await BillingService.getActiveSubscription(user.id);
    if (!subscription || subscription.id !== subscriptionId) {
        throw new APIError("not_found:api", "Subscription not found");
    }

    if (!subscription.cancelAtPeriodEnd) {
        throw new APIError("bad_request:api", "Subscription is not scheduled for cancellation");
    }

    // Reactivate in Dodo
    await dodoClient.subscriptions.update(subscription.dodoSubscriptionId, {
        cancel_at_next_billing_date: false,
    });

    // Update local record
    await BillingService.updateSubscriptionStatus(
        subscription.dodoSubscriptionId,
        "active",
        {
            cancelAtPeriodEnd: false,
            cancellationReason: null,
            cancelledAt: null,
        }
    );

    return ctx.json({ success: true, message: "Subscription reactivated" });
}

/**
 * Change subscription plan (upgrade/downgrade)
 * POST /billing/subscription/change-plan
 *
 * Upgrade: Immediate proration - user pays difference and gets extra tokens now
 * Downgrade: Scheduled - user keeps current plan until period end, then switches
 */
export async function changePlan(ctx: Context) {
    const user = ctx.get("user");
    const body = await ctx.req.json();
    const { subscriptionId, newPlanId } = body;

    // Get current subscription
    const subscription = await BillingService.getActiveSubscription(user.id);
    if (!subscription || subscription.id !== subscriptionId) {
        throw new APIError("not_found:api", "Subscription not found");
    }

    // Get new plan
    const newPlan = await BillingService.getPlanById(newPlanId);
    if (!newPlan) {
        throw new APIError("not_found:api", "New plan not found");
    }

    if (newPlan.id === subscription.planId) {
        throw new APIError("bad_request:api", "You are already on this plan");
    }

    // Check if this is already the pending plan
    if (newPlan.id === subscription.pendingPlanId) {
        throw new APIError("bad_request:api", "This plan is already scheduled");
    }

    // Determine upgrade vs downgrade and handle accordingly
    const isUpgrade = BillingService.isUpgrade(subscription.plan, newPlan);

    if (isUpgrade) {
        const result = await BillingService.upgradePlan({
            userId: user.id,
            currentSubscription: subscription,
            newPlan,
        });

        return ctx.json({
            success: true,
            type: "upgrade",
            // Tokens are credited via webhook after payment confirmation
            message: result.pendingPayment
                ? `Upgrading to ${newPlan.name}. ${result.estimatedTokenAdjustment.toLocaleString()} tokens will be added once payment confirms.`
                : `Upgraded to ${newPlan.name}!`,
            effectiveImmediately: result.effectiveImmediately,
            pendingPayment: result.pendingPayment,
            newPlan: {
                id: newPlan.id,
                name: newPlan.name,
                priceInCents: newPlan.priceInCents,
                creditsIncluded: newPlan.creditsIncluded,
            },
            // Expected values - actual credit happens via webhook
            estimatedTokenAdjustment: result.estimatedTokenAdjustment,
            estimatedCharge: result.estimatedCharge,
        });
    } else {
        const result = await BillingService.downgradePlan({
            userId: user.id,
            currentSubscription: subscription,
            newPlan,
        });

        return ctx.json({
            success: true,
            type: "downgrade",
            message: `Plan will change to ${newPlan.name} at the end of your billing period`,
            effectiveImmediately: false,
            scheduledFor: result.scheduledFor,
            pendingPlan: {
                id: result.pendingPlanId,
                name: result.pendingPlanName,
            },
            tokenAdjustment: 0, // No immediate token change for downgrades
        });
    }
}

/**
 * Cancel a pending downgrade
 * POST /billing/subscription/cancel-downgrade
 */
export async function cancelDowngrade(ctx: Context) {
    const user = ctx.get("user");
    const body = await ctx.req.json();
    const { subscriptionId } = body;

    // Get current subscription
    const subscription = await BillingService.getActiveSubscription(user.id);
    if (!subscription || subscription.id !== subscriptionId) {
        throw new APIError("not_found:api", "Subscription not found");
    }

    if (!subscription.pendingPlanId) {
        throw new APIError("bad_request:api", "No pending plan change to cancel");
    }

    await BillingService.cancelPendingDowngrade({
        userId: user.id,
        currentSubscription: subscription,
    });

    return ctx.json({
        success: true,
        message: "Pending plan change cancelled",
    });
}

/**
 * Calculate top-up price (utility endpoint)
 * GET /billing/topup-price?tokens=100000
 */
export async function calculateTopupPrice(ctx: Context) {
    const tokensParam = ctx.req.query("tokens");
    const tokens = parseInt(tokensParam || "0");

    if (tokens < 1000) {
        return ctx.json({
            error: "Minimum purchase is 1,000 tokens",
            minTokens: 1000,
        }, 400);
    }

    const { amountInCents, amountDisplay } = BillingService.calculateTopupPrice(tokens);

    return ctx.json({
        tokens,
        amountInCents,
        amountDisplay,
        rate: "1,000 tokens = $3.00",
    });
}

/**
 * Get user's billing address
 * GET /billing/billing-details
 */
export async function getBillingDetails(ctx: Context) {
    const user = ctx.get("user");

    const config = await db
        .select({ billingAddress: userConfig.billingAddress })
        .from(userConfig)
        .where(eq(userConfig.userId, user.id))
        .limit(1);

    const billingAddress = config[0]?.billingAddress || null;

    return ctx.json({
        hasBillingDetails: !!billingAddress,
        billingAddress,
    });
}

/**
 * Save user's billing address
 * POST /billing/billing-details
 */
export async function saveBillingDetails(ctx: Context) {
    const user = ctx.get("user");
    const body = await ctx.req.json();

    const billingAddress: BillingAddress = {
        street: body.street,
        city: body.city,
        state: body.state,
        zipcode: body.zipcode,
        country: body.country,
    };

    // Upsert billing address
    const existing = await db
        .select({ id: userConfig.id })
        .from(userConfig)
        .where(eq(userConfig.userId, user.id))
        .limit(1);

    if (existing.length > 0) {
        await db
            .update(userConfig)
            .set({ billingAddress })
            .where(eq(userConfig.userId, user.id));
    }

    return ctx.json({
        success: true,
        billingAddress,
    });
}
