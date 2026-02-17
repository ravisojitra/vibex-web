import { db } from "@/lib/db";
import { plans, subscriptions, transactions, userConfig, type BillingAddress } from "@/lib/schema";
import { eq, and, desc, sql } from "drizzle-orm";
import type { Plan, Subscription } from "@/lib/schema";
import { TokenService } from "./token.service";
import { dodoClient } from "@/lib/auth";

/**
 * Billing configuration constants
 */
export const BILLING_CONFIG = {
    FREE_TRIAL_TOKENS: parseInt(process.env.FREE_TRIAL_TOKENS || "1000000"),
    LOW_TOKEN_THRESHOLD: 100000,
    MIN_TOPUP_TOKENS: 1000,
    TOPUP_RATE_PER_1K_CENTS: 300, // $3 per 1000 tokens
} as const;

/**
 * Response types
 */
export interface SubscriptionWithPlan extends Subscription {
    plan: Plan;
}

export interface BillingStatusResponse {
    tokenBalance: number;
    subscription: SubscriptionWithPlan | null;
    canPurchaseTopup: boolean;
    isLowBalance: boolean;
}

export interface PlansResponse {
    monthly: Plan[];
    yearly: Plan[];
}

export interface TransactionsResponse {
    transactions: (typeof transactions.$inferSelect)[];
    total: number;
    hasMore: boolean;
}

/**
 * BillingService - Core billing business logic
 */
export class BillingService {
    /**
     * Get all active plans grouped by interval
     */
    static async getPlans(): Promise<PlansResponse> {
        const allPlans = await db
            .select()
            .from(plans)
            .where(eq(plans.isActive, true))
            .orderBy(plans.displayOrder);

        return {
            monthly: allPlans.filter((p) => p.interval === "monthly"),
            yearly: allPlans.filter((p) => p.interval === "yearly"),
        };
    }

    /**
     * Get user's complete billing status
     */
    static async getBillingStatus(userId: string): Promise<BillingStatusResponse> {
        const [tokenBalance, subscription] = await Promise.all([
            TokenService.getBalance(userId),
            this.getActiveSubscription(userId),
        ]);

        return {
            tokenBalance,
            subscription,
            canPurchaseTopup: true,
            isLowBalance: tokenBalance < BILLING_CONFIG.LOW_TOKEN_THRESHOLD,
        };
    }



    /**
     * Get a plan by ID
     */
    static async getPlanById(planId: string): Promise<Plan | null> {
        const [plan] = await db
            .select()
            .from(plans)
            .where(eq(plans.id, planId))
            .limit(1);

        return plan || null;
    }

    /**
     * Get a plan by Dodo product ID
     */
    static async getPlanByDodoProductId(dodoProductId: string): Promise<Plan | null> {
        const [plan] = await db
            .select()
            .from(plans)
            .where(eq(plans.dodoProductId, dodoProductId))
            .limit(1);

        return plan || null;
    }

    /**
     * Get user's active subscription with plan details
     */
    static async getActiveSubscription(userId: string): Promise<SubscriptionWithPlan | null> {
        const result = await db
            .select({
                subscription: subscriptions,
                plan: plans,
            })
            .from(subscriptions)
            .innerJoin(plans, eq(subscriptions.planId, plans.id))
            .where(
                and(
                    eq(subscriptions.userId, userId),
                    eq(subscriptions.status, "active")
                )
            )
            .limit(1);

        if (!result?.[0]) {
            return null;
        }

        return {
            ...result[0].subscription,
            plan: result[0].plan,
        };
    }

    /**
     * Get subscription by Dodo subscription ID
     */
    static async getSubscriptionByDodoId(dodoSubscriptionId: string): Promise<Subscription | null> {
        const [subscription] = await db
            .select()
            .from(subscriptions)
            .where(eq(subscriptions.dodoSubscriptionId, dodoSubscriptionId))
            .limit(1);

        return subscription || null;
    }

    /**
     * Get subscription with plan details by Dodo subscription ID
     */
    static async getSubscriptionWithPlanByDodoId(dodoSubscriptionId: string): Promise<SubscriptionWithPlan | null> {
        const result = await db
            .select({
                subscription: subscriptions,
                plan: plans,
            })
            .from(subscriptions)
            .innerJoin(plans, eq(subscriptions.planId, plans.id))
            .where(eq(subscriptions.dodoSubscriptionId, dodoSubscriptionId))
            .limit(1);

        if (!result?.[0]) {
            return null;
        }

        return {
            ...result[0].subscription,
            plan: result[0].plan,
        };
    }

    /**
     * Get user's transaction history
     */
    static async getTransactions(
        userId: string,
        options?: { limit?: number; offset?: number; type?: string }
    ): Promise<TransactionsResponse> {
        const limit = options?.limit ?? 20;
        const offset = options?.offset ?? 0;

        const whereConditions = [eq(transactions.userId, userId)];
        if (options?.type) {
            whereConditions.push(eq(transactions.type, options.type as any));
        }

        const txs = await db
            .select()
            .from(transactions)
            .where(and(...whereConditions))
            .orderBy(desc(transactions.createdAt))
            .limit(limit + 1)
            .offset(offset);

        const hasMore = txs.length > limit;
        if (hasMore) {
            txs.pop();
        }

        const countResult = await db
            .select({ count: sql<number>`count(*)` })
            .from(transactions)
            .where(and(...whereConditions));

        return {
            transactions: txs,
            total: Number(countResult[0]?.count ?? 0),
            hasMore,
        };
    }

    /**
     * Activate subscription after successful payment
     * NOTE: This only updates subscription state - does NOT credit tokens or create transactions
     */
    static async activateSubscription(params: {
        userId: string;
        planId: string;
        dodoSubscriptionId: string;
        currentPeriodStart?: Date;
        currentPeriodEnd?: Date;
        metadata?: Record<string, any>;
    }): Promise<Subscription | null> {
        const now = new Date();

        const [subscription] = await db
            .insert(subscriptions)
            .values({
                userId: params.userId,
                planId: params.planId,
                dodoSubscriptionId: params.dodoSubscriptionId,
                status: "active",
                currentPeriodStart: params.currentPeriodStart || now,
                currentPeriodEnd: params.currentPeriodEnd,
                nextBillingDate: params.currentPeriodEnd,
                cancelAtPeriodEnd: false,
                createdAt: now,
                updatedAt: now,
            })
            .onConflictDoUpdate({
                target: subscriptions.dodoSubscriptionId,
                set: {
                    status: "active",
                    currentPeriodStart: params.currentPeriodStart || now,
                    currentPeriodEnd: params.currentPeriodEnd,
                    nextBillingDate: params.currentPeriodEnd,
                    cancelAtPeriodEnd: false,
                    updatedAt: now,
                },
            })
            .returning();

        return subscription || null;
    }

    /**
     * Update subscription status
     */
    static async updateSubscriptionStatus(
        dodoSubscriptionId: string,
        status: "active" | "cancelled" | "expired" | "on_hold" | "pending",
        additionalData?: Partial<typeof subscriptions.$inferInsert>
    ): Promise<void> {
        await db
            .update(subscriptions)
            .set({
                status,
                ...additionalData,
                updatedAt: new Date(),
            })
            .where(eq(subscriptions.dodoSubscriptionId, dodoSubscriptionId));
    }

    /**
     * Handle subscription renewal - update period only
     * NOTE: Does NOT credit tokens or create transactions - payment.succeeded handles that
     */
    static async renewSubscription(
        dodoSubscriptionId: string,
        newPeriodEnd: Date,
        metadata?: Record<string, any>
    ): Promise<void> {
        await db
            .update(subscriptions)
            .set({
                currentPeriodEnd: newPeriodEnd,
                nextBillingDate: newPeriodEnd,
                status: "active",
                updatedAt: new Date(),
            })
            .where(eq(subscriptions.dodoSubscriptionId, dodoSubscriptionId));

        console.log(`[BillingService] Updated subscription period: ${dodoSubscriptionId}, new end: ${newPeriodEnd}`);
    }

    /**
     * Handle subscription cancellation
     */
    static async cancelSubscription(
        dodoSubscriptionId: string,
        cancelledAt: Date,
        endsAt?: Date,
        reason?: string
    ): Promise<void> {
        await db
            .update(subscriptions)
            .set({
                status: "cancelled",
                cancelledAt,
                currentPeriodEnd: endsAt || undefined,
                cancellationReason: reason,
                updatedAt: new Date(),
            })
            .where(eq(subscriptions.dodoSubscriptionId, dodoSubscriptionId));

        console.log(`[BillingService] Subscription ${dodoSubscriptionId} cancelled`);
    }

    /**
     * Determine if a plan change is an upgrade or downgrade
     */
    static isUpgrade(currentPlan: Plan, newPlan: Plan): boolean {
        // Same interval: compare token allocation
        if (currentPlan.interval === newPlan.interval) {
            return newPlan.creditsIncluded > currentPlan.creditsIncluded;
        }
        // Different interval: yearly is considered higher tier than monthly
        return newPlan.interval === "yearly";
    }

    /**
     * Calculate proration details for plan changes
     */
    private static calculateProration(
        currentSubscription: SubscriptionWithPlan,
        newPlan: Plan
    ): {
        daysRemaining: number;
        totalDays: number;
        netCharge: number;
        tokenAdjustment: number;
    } {
        const oldPlan = currentSubscription.plan;
        const now = new Date();
        const periodEnd = currentSubscription.currentPeriodEnd
            ? new Date(currentSubscription.currentPeriodEnd)
            : now;

        const daysRemaining = Math.max(0, Math.ceil((periodEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
        const totalDays = oldPlan.interval === "monthly" ? 30 : 365;
        const netCharge = Math.max(0, newPlan.priceInCents - oldPlan.priceInCents);
        const tokenAdjustment = newPlan.creditsIncluded - oldPlan.creditsIncluded;

        return {
            daysRemaining,
            totalDays,
            netCharge,
            tokenAdjustment,
        };
    }

    /**
     * Upgrade plan - Uses difference_immediately proration mode
     *
     * Strategy: difference_immediately
     * - User charged price difference instantly ($25 for $25→$50 upgrade)
     * - New plan active immediately after payment confirms
     * - Tokens credited via webhook to prevent fraud/payment failure issues
     *
     * WHY WAIT FOR WEBHOOK?
     * If we credit tokens immediately and payment fails (declined, fraud, chargeback),
     * user gets free tokens. Webhook ensures payment is confirmed before crediting.
     *
     * Flow:
     * 1. Call Dodo changePlan with difference_immediately
     * 2. Set planChangeType to "upgrade" (marks pending state)
     * 3. Create PENDING transaction
     * 4. subscription.updated webhook confirms → completeUpgrade() credits tokens
     */
    static async upgradePlan(params: {
        userId: string;
        currentSubscription: SubscriptionWithPlan;
        newPlan: Plan;
    }): Promise<{
        success: boolean;
        pendingPayment: boolean;
        estimatedTokenAdjustment: number;
        estimatedCharge: number;
        effectiveImmediately: boolean;
    }> {
        const { userId, currentSubscription, newPlan } = params;
        const oldPlan = currentSubscription.plan;

        // Calculate expected proration (for display only - Dodo handles actual billing)
        const proration = this.calculateProration(currentSubscription, newPlan);

        // Generate idempotency key for this upgrade operation
        const upgradeKey = `upgrade_${currentSubscription.id}_${newPlan.id}_${Date.now()}`;

        try {
            // 1. Call Dodo changePlan API with difference_immediately
            // This charges the user the price difference ($25 for $25→$50 upgrade)
            await dodoClient.subscriptions.changePlan(currentSubscription.dodoSubscriptionId, {
                product_id: newPlan.dodoProductId,
                proration_billing_mode: "difference_immediately",
                quantity: 1,
            });

            // 2. Update local subscription to "pending upgrade" state
            // Note: planId is NOT updated yet - webhook will confirm the change
            await db
                .update(subscriptions)
                .set({
                    planChangeType: "upgrade",
                    planChangeInitiatedAt: new Date(),
                    pendingUpgradePaymentId: upgradeKey,
                    pendingPlanId: newPlan.id, // Store pending plan for webhook
                    // Clear any previous cancellation flags
                    cancelAtPeriodEnd: false,
                    updatedAt: new Date(),
                })
                .where(eq(subscriptions.id, currentSubscription.id));

            // 3. Create PENDING transaction record (will be updated by webhook)
            await this.createTransaction({
                userId,
                subscriptionId: currentSubscription.id,
                type: "plan_change",
                status: "pending", // IMPORTANT: Not succeeded yet
                amountInCents: proration.netCharge,
                creditsGranted: 0, // Will be updated by webhook
                tokensChanged: 0, // Will be updated by webhook
                description: `Upgrade pending: ${oldPlan.name} to ${newPlan.name}`,
                metadata: {
                    upgradeKey,
                    upgradeType: "immediate",
                    oldPlanId: oldPlan.id,
                    newPlanId: newPlan.id,
                    expectedTokenAdjustment: proration.tokenAdjustment,
                    expectedCharge: proration.netCharge,
                },
            });

            console.log(
                `[BillingService] Upgrade initiated: ${oldPlan.name} -> ${newPlan.name}, ` +
                `awaiting payment confirmation. Key: ${upgradeKey}`
            );

            return {
                success: true,
                pendingPayment: true,
                estimatedTokenAdjustment: proration.tokenAdjustment,
                estimatedCharge: proration.netCharge,
                effectiveImmediately: true, // Will be effective once payment confirms
            };
        } catch (error) {
            console.error(`[BillingService] Upgrade failed:`, error);
            throw error;
        }
    }

    /**
     * Complete an upgrade after payment confirmation
     * Called by webhook handler when payment.succeeded confirms the upgrade payment
     *
     * This is where tokens are actually credited - only after payment is confirmed
     */
    static async completeUpgrade(params: {
        dodoSubscriptionId: string;
        newProductId: string;
        paymentId?: string;
        webhookPayload?: Record<string, any>;
    }): Promise<{
        success: boolean;
        tokensGranted: number;
        userId?: string;
    }> {
        const { dodoSubscriptionId, newProductId, paymentId, webhookPayload } = params;

        // Get subscription with current plan
        const subscriptionWithPlan = await this.getSubscriptionWithPlanByDodoId(dodoSubscriptionId);
        if (!subscriptionWithPlan) {
            console.error(`[BillingService] completeUpgrade: Subscription not found: ${dodoSubscriptionId}`);
            return { success: false, tokensGranted: 0 };
        }

        // Verify this is a pending upgrade
        if (subscriptionWithPlan.planChangeType !== "upgrade") {
            console.log(`[BillingService] completeUpgrade: No pending upgrade for ${dodoSubscriptionId}`);
            return { success: false, tokensGranted: 0 };
        }

        // Get the pending plan (new plan)
        const pendingPlanId = subscriptionWithPlan.pendingPlanId;
        if (!pendingPlanId) {
            console.error(`[BillingService] completeUpgrade: No pending plan ID for ${dodoSubscriptionId}`);
            return { success: false, tokensGranted: 0 };
        }

        // Get new plan - first try by product ID, then by plan ID
        let newPlan = await this.getPlanByDodoProductId(newProductId);
        if (!newPlan) {
            newPlan = await this.getPlanById(pendingPlanId);
        }
        if (!newPlan) {
            console.error(`[BillingService] completeUpgrade: New plan not found for product: ${newProductId}`);
            return { success: false, tokensGranted: 0 };
        }

        const oldPlan = subscriptionWithPlan.plan;
        const userId = subscriptionWithPlan.userId;

        // Calculate token adjustment (difference between new and old plan for remaining period)
        const proration = this.calculateProration(subscriptionWithPlan, newPlan);

        // Generate idempotency key based on subscription and upgrade
        const idempotencyKey = `upgrade_complete_${dodoSubscriptionId}_${newPlan.id}_${paymentId || Date.now()}`;

        // Credit tokens with idempotency protection
        let tokenResult = { balanceBefore: 0, balanceAfter: 0, tokensAdded: 0, alreadyProcessed: false };

        if (proration.tokenAdjustment > 0) {
            tokenResult = await TokenService.creditTokensIdempotent(
                userId,
                proration.tokenAdjustment,
                "subscription",
                idempotencyKey
            );

            if (tokenResult.alreadyProcessed) {
                console.log(`[BillingService] completeUpgrade: Tokens already credited: ${idempotencyKey}`);
            }
        }

        // Update subscription to new plan (clear pending state)
        await db
            .update(subscriptions)
            .set({
                planId: newPlan.id,
                pendingPlanId: null,
                planChangeType: null,
                planChangeInitiatedAt: null,
                pendingUpgradePaymentId: null,
                cancelAtPeriodEnd: false,
                updatedAt: new Date(),
            })
            .where(eq(subscriptions.dodoSubscriptionId, dodoSubscriptionId));

        // Create succeeded transaction (if not already processed)
        if (!tokenResult.alreadyProcessed) {
            await this.createTransaction({
                userId,
                subscriptionId: subscriptionWithPlan.id,
                type: "plan_change",
                status: "succeeded",
                amountInCents: proration.netCharge,
                creditsGranted: proration.tokenAdjustment,
                tokensChanged: proration.tokenAdjustment,
                balanceBefore: tokenResult.balanceBefore,
                balanceAfter: tokenResult.balanceAfter,
                dodoPaymentId: paymentId,
                idempotencyKey,
                description: `Upgraded from ${oldPlan.name} to ${newPlan.name}`,
                metadata: {
                    webhookPayload,
                    upgradeType: "immediate",
                    oldPlanId: oldPlan.id,
                    newPlanId: newPlan.id,
                    proration,
                },
            });
        }

        console.log(
            `[BillingService] completeUpgrade: ${oldPlan.name} -> ${newPlan.name}, ` +
            `tokens: +${tokenResult.tokensAdded}, already processed: ${tokenResult.alreadyProcessed}`
        );

        return {
            success: true,
            tokensGranted: tokenResult.tokensAdded,
            userId,
        };
    }

    /**
     * Downgrade plan - Uses Dodo changePlan with scheduled billing
     *
     * IMPORTANT: Uses native changePlan API with do_not_bill proration mode
     * instead of the cancel+create pattern. This ensures:
     * - Atomic plan switch at period end
     * - No duplicate subscriptions
     * - User keeps current tokens until period end
     * - New plan tokens credited via subscription.renewed webhook
     *
     * Flow:
     * 1. Call Dodo changePlan with do_not_bill (change takes effect at renewal)
     * 2. Set planChangeType to "downgrade" and pendingPlanId
     * 3. At period end, subscription.renewed fires with new plan
     * 4. Webhook handler calls completeDowngrade() to credit new tokens
     */
    static async downgradePlan(params: {
        userId: string;
        currentSubscription: SubscriptionWithPlan;
        newPlan: Plan;
    }): Promise<{
        success: boolean;
        scheduledFor: Date | null;
        pendingPlanId: string;
        pendingPlanName: string;
    }> {
        const { userId, currentSubscription, newPlan } = params;
        const oldPlan = currentSubscription.plan;

        try {
            // For downgrades, we schedule the change for the next billing period
            // by setting cancel_at_next_billing_date. The webhook handler will
            // then activate the new plan when the current period ends.
            //
            // Note: We store pendingPlanId locally and handle the transition
            // in the subscription.cancelled webhook, which will create a new
            // subscription with the downgraded plan.
            await dodoClient.subscriptions.update(currentSubscription.dodoSubscriptionId, {
                cancel_at_next_billing_date: true,
            });

            // 2. Update local subscription with pending plan info
            await db
                .update(subscriptions)
                .set({
                    pendingPlanId: newPlan.id,
                    planChangeType: "downgrade",
                    planChangeInitiatedAt: new Date(),
                    cancelAtPeriodEnd: true,
                    updatedAt: new Date(),
                })
                .where(eq(subscriptions.id, currentSubscription.id));

            // 3. Create transaction record for audit trail
            await this.createTransaction({
                userId,
                subscriptionId: currentSubscription.id,
                type: "plan_change",
                status: "pending", // Will complete at period end
                amountInCents: 0, // No charge for downgrade scheduling
                creditsGranted: 0,
                tokensChanged: 0,
                description: `Downgrade scheduled: ${oldPlan.name} to ${newPlan.name}`,
                metadata: {
                    downgradeType: "scheduled",
                    oldPlanId: oldPlan.id,
                    newPlanId: newPlan.id,
                    scheduledFor: currentSubscription.currentPeriodEnd?.toISOString(),
                },
            });

            console.log(
                `[BillingService] Downgrade scheduled: ${oldPlan.name} -> ${newPlan.name} ` +
                `at period end: ${currentSubscription.currentPeriodEnd}`
            );

            return {
                success: true,
                scheduledFor: currentSubscription.currentPeriodEnd,
                pendingPlanId: newPlan.id,
                pendingPlanName: newPlan.name,
            };
        } catch (error) {
            console.error(`[BillingService] Downgrade scheduling failed:`, error);
            throw error;
        }
    }

    /**
     * Complete a downgrade when subscription.cancelled webhook fires
     * Creates a new subscription with the pending (downgraded) plan
     *
     * Called by webhook handler when the old subscription ends
     * This credits the new plan's full token allocation
     */
    static async completeDowngrade(params: {
        userId: string;
        oldSubscription: SubscriptionWithPlan;
        customerId: string;
    }): Promise<{
        success: boolean;
        newSubscriptionId?: string;
        tokensGranted: number;
    }> {
        const { userId, oldSubscription, customerId } = params;

        // Get the pending plan
        const pendingPlanId = oldSubscription.pendingPlanId;
        if (!pendingPlanId) {
            console.error(`[BillingService] completeDowngrade: No pending plan for subscription`);
            return { success: false, tokensGranted: 0 };
        }

        const newPlan = await this.getPlanById(pendingPlanId);
        if (!newPlan) {
            console.error(`[BillingService] completeDowngrade: Pending plan not found: ${pendingPlanId}`);
            return { success: false, tokensGranted: 0 };
        }

        const oldPlan = oldSubscription.plan;

        try {
            // 1. Create new subscription in Dodo with the downgraded plan
            const newDodoSub = await dodoClient.subscriptions.create({
                customer: { customer_id: customerId },
                product_id: newPlan.dodoProductId,
                quantity: 1,
                billing: { city: "", country: "US", state: "", street: "", zipcode: "" },
            });

            console.log(`[BillingService] completeDowngrade: Created new subscription: ${newDodoSub.subscription_id}`);

            // 2. Mark old subscription as expired
            await db
                .update(subscriptions)
                .set({
                    status: "expired",
                    pendingPlanId: null,
                    planChangeType: null,
                    planChangeInitiatedAt: null,
                    updatedAt: new Date(),
                })
                .where(eq(subscriptions.id, oldSubscription.id));

            // Note: The subscription.active webhook will handle:
            // - Creating the new subscription record
            // - Crediting the new plan's tokens
            // We return success here and let the webhook complete the flow

            console.log(
                `[BillingService] completeDowngrade: ${oldPlan.name} -> ${newPlan.name}, ` +
                `new subscription: ${newDodoSub.subscription_id}`
            );

            return {
                success: true,
                newSubscriptionId: newDodoSub.subscription_id,
                tokensGranted: 0, // Tokens will be credited by subscription.active webhook
            };
        } catch (error) {
            console.error(`[BillingService] completeDowngrade failed:`, error);
            return { success: false, tokensGranted: 0 };
        }
    }

    /**
     * Cancel a pending downgrade
     * Clears pendingPlanId and reactivates subscription
     */
    static async cancelPendingDowngrade(params: {
        userId: string;
        currentSubscription: SubscriptionWithPlan;
    }): Promise<{ success: boolean }> {
        const { currentSubscription } = params;

        if (!currentSubscription.pendingPlanId) {
            throw new Error("No pending downgrade to cancel");
        }

        // Clear pending plan and reactivate subscription
        await db
            .update(subscriptions)
            .set({
                pendingPlanId: null,
                planChangeType: null,
                planChangeInitiatedAt: null,
                cancelAtPeriodEnd: false,
                updatedAt: new Date(),
            })
            .where(eq(subscriptions.id, currentSubscription.id));

        // Reactivate in Dodo
        await dodoClient.subscriptions.update(currentSubscription.dodoSubscriptionId, {
            cancel_at_next_billing_date: false,
        });

        console.log(
            `[BillingService] Cancelled pending downgrade for subscription ${currentSubscription.id}`
        );

        return { success: true };
    }

    /**
     * @deprecated Use upgradePlan() or downgradePlan() instead
     * Kept for backward compatibility during migration
     */
    static async changePlanWithProration(params: {
        userId: string;
        currentSubscription: SubscriptionWithPlan;
        newPlan: Plan;
    }): Promise<{ success: boolean; tokenAdjustment: number; netCharge: number }> {
        const isUpgrade = this.isUpgrade(params.currentSubscription.plan, params.newPlan);

        if (isUpgrade) {
            const result = await this.upgradePlan(params);
            return {
                success: result.success,
                tokenAdjustment: result.estimatedTokenAdjustment,
                netCharge: result.estimatedCharge,
            };
        } else {
            await this.downgradePlan(params);
            return {
                success: true,
                tokenAdjustment: 0, // No immediate token change for downgrades
                netCharge: 0,
            };
        }
    }

    /**
     * Create a transaction record
     */
    static async createTransaction(params: {
        userId: string;
        subscriptionId?: string;
        projectId?: string;
        type: "subscription" | "topup" | "plan_change" | "usage" | "bonus" | "adjustment";
        status: "pending" | "succeeded" | "failed" | "cancelled";
        amountInCents: number;
        creditsGranted?: number;
        tokensChanged?: number;
        balanceBefore?: number;
        balanceAfter?: number;
        dodoPaymentId?: string;
        dodoCheckoutSessionId?: string;
        description?: string;
        metadata?: Record<string, any>;
        idempotencyKey?: string;
    }): Promise<typeof transactions.$inferSelect | null> {
        const [transaction] = await db
            .insert(transactions)
            .values({
                userId: params.userId,
                subscriptionId: params.subscriptionId,
                type: params.type,
                status: params.status,
                amountInCents: params.amountInCents,
                currency: "USD",
                creditsGranted: params.creditsGranted ?? 0,
                tokensChanged: params.tokensChanged ?? 0,
                balanceBefore: params.balanceBefore,
                balanceAfter: params.balanceAfter,
                dodoPaymentId: params.dodoPaymentId,
                dodoCheckoutSessionId: params.dodoCheckoutSessionId,
                description: params.description,
                metadata: params.metadata ?? {},
                idempotencyKey: params.idempotencyKey,
                createdAt: new Date(),
                updatedAt: new Date(),
            })
            .returning();

        return transaction || null;
    }

    /**
     * Calculate top-up price
     * Rate: 1,000 tokens = $3 (300 cents)
     */
    static calculateTopupPrice(tokens: number): {
        amountInCents: number;
        amountDisplay: string;
    } {
        const amountInCents = Math.ceil((tokens / 1000) * BILLING_CONFIG.TOPUP_RATE_PER_1K_CENTS);
        const amountDisplay = `$${(amountInCents / 100).toFixed(2)}`;
        return { amountInCents, amountDisplay };
    }

    /**
     * Get user's billing address
     */
    static async getUserBillingAddress(userId: string): Promise<BillingAddress | null> {
        const [config] = await db
            .select({ billingAddress: userConfig.billingAddress })
            .from(userConfig)
            .where(eq(userConfig.userId, userId))
            .limit(1);

        return config?.billingAddress || null;
    }
}
