import { db } from "@/lib/db";
import { userConfig } from "@/lib/schema";
import { eq } from "drizzle-orm";
import { BillingService } from "./billing.service";
import { TokenService } from "./token.service";
import type { PaymentFailedWebhookEvent, PaymentSucceededWebhookEvent, SubscriptionActiveWebhookEvent, SubscriptionCancelledWebhookEvent, SubscriptionOnHoldWebhookEvent, SubscriptionRenewedWebhookEvent, SubscriptionUpdatedWebhookEvent, UnsafeUnwrapWebhookEvent } from "dodopayments/resources/index.mjs";

/**
 * ============================================
 * WEBHOOK ARCHITECTURE OVERVIEW
 * ============================================
 *
 * CRITICAL PRINCIPLE: Transactions are ONLY created from payment events.
 * Subscription events update subscription state only - they don't have payment info.
 *
 * Event Flow:
 *
 * NEW SUBSCRIPTION:
 *   1. payment.succeeded (has payment_id) → Create SUCCEEDED transaction, credit tokens
 *   2. subscription.active → Update subscription status to "active" (NO transaction)
 *
 * RENEWAL:
 *   1. payment.succeeded (has payment_id) → Create SUCCEEDED transaction, credit tokens
 *   2. subscription.renewed → Update subscription period (NO transaction)
 *
 * UPGRADE (difference_immediately):
 *   1. upgradePlan() → Creates PENDING transaction, sets planChangeType="upgrade"
 *   2. payment.succeeded → Detects upgrade, calls completeUpgrade(), creates SUCCEEDED transaction
 *   3. subscription.updated → Logs confirmation (NO transaction)
 *
 * DOWNGRADE (cancel + create new):
 *   1. downgradePlan() → Creates PENDING transaction, sets planChangeType="downgrade"
 *   2. subscription.cancelled → Calls completeDowngrade(), creates new Dodo subscription
 *   3. payment.succeeded → Credits new plan tokens, creates SUCCEEDED transaction
 *   4. subscription.active → Updates subscription status (NO transaction)
 *
 * PAYMENT FAILED:
 *   1. payment.failed → Creates FAILED transaction, updates subscription status
 *
 * ============================================
 */

/**
 * Get user by Dodo customer ID
 */
async function getUserByDodoCustomerId(dodoCustomerId: string): Promise<{ id: string; userId: string } | null> {
    const [config] = await db
        .select({ id: userConfig.id, userId: userConfig.userId })
        .from(userConfig)
        .where(eq(userConfig.dodoCustomerId, dodoCustomerId))
        .limit(1);

    return config || null;
}

/**
 * Extract customer ID from various payload structures
 */
function extractCustomerId(data: Record<string, any>): string | null {
    // Try various locations where customer_id might be
    if (data.customer_id) return data.customer_id;
    if (data.customer?.customer_id) return data.customer.customer_id;
    if (data.billing?.customer_id) return data.billing.customer_id;
    return null;
}

/**
 * Handle subscription.active webhook event
 * Triggered when a subscription becomes active (new subscription or reactivation)
 *
 * IMPORTANT: This event does NOT have payment_id.
 * - Only updates subscription status in our DB
 * - Does NOT create transaction (payment.succeeded does that)
 * - Does NOT credit tokens (payment.succeeded does that)
 *
 * @param data - Subscription active webhook data
 * @param webhookPayload - Full webhook payload for metadata storage
 */
async function handleSubscriptionActive(
    data: SubscriptionActiveWebhookEvent.Data,
    webhookPayload?: Record<string, any>
): Promise<void> {
    console.log(`[Webhook] handleSubscriptionActive called`, data);

    const subscription_id = data.subscription_id;
    const customer_id = data.customer?.customer_id || (data as any).customer_id;
    const product_id = data.product_id;
    const current_period_start = (data as any).previous_billing_date || (data as any).created_at || undefined;
    const current_period_end = data.next_billing_date;

    if (!customer_id) {
        console.error(`[Webhook] No customer_id found in subscription.active payload`);
        return;
    }

    // Get user by Dodo customer ID
    const userConfigRecord = await getUserByDodoCustomerId(customer_id);
    if (!userConfigRecord) {
        console.error(`[Webhook] User not found for customer: ${customer_id}`);
        return;
    }

    // Get plan by Dodo product ID
    const plan = await BillingService.getPlanByDodoProductId(product_id);
    console.log({ plan })
    if (!plan) {
        console.error(`[Webhook] Plan not found for product: ${product_id}`);
        return;
    }

    // Activate/update subscription in our DB
    // NOTE: This only updates subscription state - NO tokens, NO transaction
    // Token credits and transaction creation happen in payment.succeeded webhook
    await BillingService.activateSubscription({
        userId: userConfigRecord.userId,
        planId: plan.id,
        dodoSubscriptionId: subscription_id,
        currentPeriodStart: current_period_start ? new Date(current_period_start) : undefined,
        currentPeriodEnd: current_period_end ? new Date(current_period_end) : undefined,
        metadata: webhookPayload ? { subscriptionActiveWebhook: webhookPayload } : undefined,
    });

    console.log(
        `[Webhook] Subscription ${subscription_id} activated for user ${userConfigRecord.userId}. ` +
        `Tokens will be credited via payment.succeeded event.`
    );
}

/**
 * Handle subscription.updated webhook event
 * Triggered after changePlan() API call completes
 *
 * IMPORTANT: This webhook does NOT have payment_id.
 * For upgrades, the actual token credit happens in payment.succeeded webhook
 * which has the payment_id and confirms payment was successful.
 *
 * This webhook serves as:
 * 1. Confirmation that subscription plan was updated in Dodo
 * 2. Fallback for edge cases (plan changes from customer portal)
 * 3. Logging for audit trail
 */
async function handleSubscriptionUpdated(data: SubscriptionUpdatedWebhookEvent.Data): Promise<void> {
    const {
        subscription_id,
        product_id,
        status,
    } = data;

    console.log(`[Webhook] Subscription updated: ${subscription_id}, ` +
        `product: ${product_id}, status: ${status}`);

    // Only process if status is active
    if (status !== "active") {
        console.log(`[Webhook] Subscription status is ${status}, no action needed`);
        return;
    }

    // Get subscription to check current state
    const subscription = await BillingService.getSubscriptionByDodoId(subscription_id);
    if (!subscription) {
        console.error(`[Webhook] Subscription not found: ${subscription_id}`);
        return;
    }

    // If there's a pending upgrade, it should be completed by payment.succeeded webhook
    // This is just a confirmation that the plan was updated
    if (subscription.planChangeType === "upgrade") {
        console.log(`[Webhook] Subscription updated with pending upgrade: ${subscription_id}. ` +
            `Tokens will be credited via payment.succeeded webhook.`);
        return;
    }

    // Log for audit purposes
    console.log(`[Webhook] Subscription updated: ${subscription_id}, product: ${product_id}`);
}

/**
 * Handle subscription.renewed webhook event
 * Triggered when a subscription successfully renews
 *
 * IMPORTANT: This event does NOT have payment_id.
 * - Only updates subscription period in our DB
 * - Does NOT create transaction (payment.succeeded does that)
 * - Does NOT credit tokens (payment.succeeded does that)
 *
 * @param data - Subscription renewed webhook data
 * @param webhookPayload - Full webhook payload for metadata storage
 */
async function handleSubscriptionRenewed(
    data: SubscriptionRenewedWebhookEvent.Data,
    webhookPayload?: Record<string, any>
): Promise<void> {
    const subscription_id = data.subscription_id;
    const current_period_end = data.next_billing_date;

    console.log(`[Webhook] Subscription renewed: ${subscription_id}, next billing: ${current_period_end}`);

    // Get subscription with plan details
    const subscriptionWithPlan = await BillingService.getSubscriptionWithPlanByDodoId(subscription_id);
    if (!subscriptionWithPlan) {
        console.error(`[Webhook] Subscription not found: ${subscription_id}`);
        return;
    }

    // Update subscription period only - NO tokens, NO transaction
    // Token credits and transaction creation happen in payment.succeeded webhook
    await BillingService.renewSubscription(
        subscription_id,
        new Date(current_period_end!),
        webhookPayload ? { subscriptionRenewedWebhook: webhookPayload } : undefined
    );

    console.log(
        `[Webhook] Subscription ${subscription_id} period updated. ` +
        `Tokens will be credited via payment.succeeded event.`
    );
}

/**
 * Handle subscription.cancelled webhook event
 * Handles both regular cancellations and scheduled downgrades
 *
 * For downgrades: Uses BillingService.completeDowngrade() which creates a new
 * subscription with the pending plan. The subscription.active webhook will then
 * credit the new plan's tokens.
 */
async function handleSubscriptionCancelled(data: SubscriptionCancelledWebhookEvent.Data): Promise<void> {
    const { subscription_id, cancelled_at } = data;
    const ends_at = (data as any).expires_at ?? data.next_billing_date;
    const cancellation_reason = (data as any).cancellation_reason;
    const customer_id = data.customer?.customer_id || (data as any).customer_id;

    console.log(`[Webhook] Subscription cancelled: ${subscription_id}`);

    // Get the subscription with plan details to check for pending downgrade
    const subscriptionWithPlan = await BillingService.getSubscriptionWithPlanByDodoId(subscription_id);

    if (subscriptionWithPlan?.pendingPlanId && subscriptionWithPlan.planChangeType === "downgrade") {
        // SCHEDULED DOWNGRADE - use BillingService to create new subscription
        console.log(`[Webhook] Processing scheduled downgrade to plan: ${subscriptionWithPlan.pendingPlanId}`);

        if (!customer_id) {
            console.error(`[Webhook] No customer_id for downgrade, cannot create new subscription`);
            // Fall through to regular cancellation
        } else {
            const result = await BillingService.completeDowngrade({
                userId: subscriptionWithPlan.userId,
                oldSubscription: subscriptionWithPlan,
                customerId: customer_id,
            });

            if (result.success) {
                console.log(`[Webhook] Downgrade initiated, new subscription: ${result.newSubscriptionId}`);
                // The subscription.active webhook will handle token credits for the new plan
                return;
            } else {
                console.error(`[Webhook] Downgrade failed, falling through to regular cancellation`);
                // Fall through to regular cancellation
            }
        }
    }

    // REGULAR CANCELLATION (or downgrade fallback)
    await BillingService.cancelSubscription(
        subscription_id,
        new Date(cancelled_at!),
        ends_at ? new Date(ends_at) : undefined,
        cancellation_reason
    );

    // Note: Tokens remain with user - they never expire
    console.log(`[Webhook] Subscription ${subscription_id} cancelled, access until: ${ends_at}`);
}

/**
 * Handle subscription.on_hold webhook event
 * Triggered when payment fails and subscription is put on hold
 */
async function handleSubscriptionOnHold(data: SubscriptionOnHoldWebhookEvent.Data): Promise<void> {
    const { subscription_id } = data;
    const onHoldReason = (data as any).on_hold_reason;

    console.log(`[Webhook] Subscription on hold: ${subscription_id}, reason: ${onHoldReason}`);

    await BillingService.updateSubscriptionStatus(subscription_id, "on_hold");
}

/**
 * Handle payment.succeeded webhook event
 * This is the SINGLE SOURCE OF TRUTH for crediting tokens and creating transactions.
 *
 * Handles:
 * 1. New subscription payments → Credit plan tokens, create SUCCEEDED transaction
 * 2. Renewal payments → Credit plan tokens, create SUCCEEDED transaction
 * 3. Upgrade payments → Complete upgrade, credit token difference, create SUCCEEDED transaction
 * 4. Top-up payments → Credit purchased tokens, create SUCCEEDED transaction
 *
 * WHY THIS APPROACH:
 * - payment.succeeded has payment_id for audit trail
 * - Confirms payment was actually successful
 * - Prevents crediting tokens if payment fails
 *
 * @param data - Payment succeeded webhook data
 * @param webhookPayload - Full webhook payload for metadata storage
 */
async function handlePaymentSucceeded(
    data: PaymentSucceededWebhookEvent.Data,
    webhookPayload?: Record<string, any>
): Promise<void> {
    console.log(`[Webhook] handlePaymentSucceeded called`);

    const payment_id = data.payment_id;
    const customer_id = extractCustomerId(data as any);
    const total_amount = data.total_amount || 0;
    const product_cart = data.product_cart;
    const subscription_id = data.subscription_id;

    console.log(`[Webhook] Payment succeeded: ${payment_id}, customer: ${customer_id}, subscription: ${subscription_id}, amount: ${total_amount}`);

    if (!customer_id) {
        console.error(`[Webhook] No customer_id found in payment.succeeded payload`);
        return;
    }

    // Get user by Dodo customer ID
    const userConfigRecord = await getUserByDodoCustomerId(customer_id);
    if (!userConfigRecord) {
        console.error(`[Webhook] User not found for customer: ${customer_id}`);
        return;
    }

    const userId = userConfigRecord.userId;
    console.log(`[Webhook] Found user: ${userId} for customer: ${customer_id}`);

    // Generate idempotency key to prevent duplicate processing
    const idempotencyKey = `payment_${payment_id}`;

    // ============================================
    // 1. TOP-UP PAYMENT
    // ============================================
    const topupProductId = process.env.DODO_TOPUP_PRODUCT_ID;
    const topupProduct = Array.isArray(product_cart)
        ? (product_cart as Array<{ product_id: string; quantity: number }>).find(
            (p) => p.product_id === topupProductId
        )
        : undefined;

    if (topupProduct) {
        const tokensAmount = topupProduct.quantity * 1000;
        console.log(`[Webhook] Top-up payment: ${tokensAmount} tokens`);

        const { balanceBefore, balanceAfter, tokensAdded, alreadyProcessed } = await TokenService.creditTokensIdempotent(
            userId,
            tokensAmount,
            "topup",
            idempotencyKey
        );

        if (!alreadyProcessed) {
            await BillingService.createTransaction({
                userId,
                type: "topup",
                status: "succeeded",
                amountInCents: total_amount,
                creditsGranted: tokensAmount,
                tokensChanged: tokensAdded,
                balanceBefore,
                balanceAfter,
                dodoPaymentId: payment_id,
                idempotencyKey,
                description: `Top-up: ${tokensAmount.toLocaleString()} tokens`,
                metadata: {
                    webhookPayload,
                    productId: topupProductId,
                    quantity: topupProduct.quantity,
                },
            });
        }

        console.log(`[Webhook] Top-up processed. Tokens: +${tokensAdded}, already processed: ${alreadyProcessed}`);
        return;
    }

    // ============================================
    // 2. SUBSCRIPTION PAYMENT (new, renewal, or upgrade)
    // ============================================
    if (subscription_id) {
        // Get subscription to check its state
        const subscription = await BillingService.getSubscriptionByDodoId(subscription_id);

        // ----------------------------------------
        // 2a. UPGRADE PAYMENT
        // ----------------------------------------
        if (subscription?.planChangeType === "upgrade" && subscription.pendingPlanId) {
            console.log(`[Webhook] Upgrade payment detected for subscription: ${subscription_id}`);

            const newProductId = Array.isArray(product_cart) && product_cart.length > 0
                ? product_cart[0]?.product_id
                : null;

            const result = await BillingService.completeUpgrade({
                dodoSubscriptionId: subscription_id,
                newProductId: newProductId || subscription.pendingPlanId,
                paymentId: payment_id,
                webhookPayload,
            });

            if (result.success) {
                console.log(`[Webhook] Upgrade completed! Tokens granted: ${result.tokensGranted}`);
            } else {
                console.error(`[Webhook] Upgrade completion failed for ${subscription_id}`);
            }
            return;
        }

        // ----------------------------------------
        // 2b. NEW SUBSCRIPTION or RENEWAL PAYMENT
        // ----------------------------------------
        // Get plan from product_cart or existing subscription
        const productId = Array.isArray(product_cart) && product_cart.length > 0
            ? product_cart[0]?.product_id
            : null;

        let plan = productId ? await BillingService.getPlanByDodoProductId(productId) : null;

        // If no plan from product_cart, try to get from existing subscription
        if (!plan && subscription) {
            const subscriptionWithPlan = await BillingService.getSubscriptionWithPlanByDodoId(subscription_id);
            plan = subscriptionWithPlan?.plan || null;
        }

        if (!plan) {
            console.error(`[Webhook] Plan not found for subscription payment. Product: ${productId}, Subscription: ${subscription_id}`);
            return;
        }

        // Determine if this is a renewal or new subscription
        const isRenewal = subscription?.status === "active";
        const paymentType = isRenewal ? "renewal" : "new subscription";

        console.log(`[Webhook] ${paymentType} payment for plan: ${plan.name} (${plan.creditsIncluded} tokens)`);

        // Credit tokens with idempotency protection
        const { balanceBefore, balanceAfter, tokensAdded, alreadyProcessed } = await TokenService.creditTokensIdempotent(
            userId,
            plan.creditsIncluded,
            "subscription",
            idempotencyKey
        );

        if (!alreadyProcessed) {
            await BillingService.createTransaction({
                userId,
                subscriptionId: subscription?.id,
                type: "subscription",
                status: "succeeded",
                amountInCents: total_amount,
                creditsGranted: plan.creditsIncluded,
                tokensChanged: tokensAdded,
                balanceBefore,
                balanceAfter,
                dodoPaymentId: payment_id,
                idempotencyKey,
                description: `${plan.name} subscription ${isRenewal ? "renewal" : "activated"}`,
                metadata: {
                    webhookPayload,
                    planId: plan.id,
                    planName: plan.name,
                    dodoSubscriptionId: subscription_id,
                    isRenewal,
                },
            });
        }

        console.log(
            `[Webhook] ${paymentType} processed. Tokens: +${tokensAdded}, ` +
            `Balance: ${balanceBefore} -> ${balanceAfter}, already processed: ${alreadyProcessed}`
        );
        return;
    }

    // ============================================
    // 3. UNKNOWN PAYMENT TYPE
    // ============================================
    console.log(`[Webhook] Unknown payment type. Payment: ${payment_id}, Product cart:`, product_cart);
}

/**
 * Handle payment.failed webhook event
 * Creates a FAILED transaction record for audit trail
 *
 * @param data - Payment failed webhook data
 * @param webhookPayload - Full webhook payload for metadata storage
 */
async function handlePaymentFailed(
    data: PaymentFailedWebhookEvent.Data,
    webhookPayload?: Record<string, any>
): Promise<void> {
    const payment_id = (data as any).payment_id;
    const customer_id = extractCustomerId(data as any);
    const failure_reason = (data as any).failure_reason;
    const subscription_id = (data as any).subscription_id;
    const total_amount = (data as any).total_amount || 0;

    console.log(`[Webhook] Payment failed: ${payment_id}, reason: ${failure_reason}`);

    if (!customer_id) {
        console.error(`[Webhook] No customer_id found in payment.failed payload`);
        return;
    }

    // Get user by Dodo customer ID
    const userConfigRecord = await getUserByDodoCustomerId(customer_id);
    if (!userConfigRecord) {
        console.error(`[Webhook] User not found for customer: ${customer_id}`);
        return;
    }

    const userId = userConfigRecord.userId;

    // If this is a subscription payment failure, update subscription status
    let subscriptionRecord = null;
    if (subscription_id) {
        subscriptionRecord = await BillingService.getSubscriptionByDodoId(subscription_id);
        if (subscriptionRecord) {
            await BillingService.updateSubscriptionStatus(subscription_id, "on_hold");
        }
    }

    // Create failed transaction record with full webhook payload
    await BillingService.createTransaction({
        userId,
        subscriptionId: subscriptionRecord?.id,
        type: subscription_id ? "subscription" : "topup",
        status: "failed",
        amountInCents: total_amount,
        creditsGranted: 0,
        tokensChanged: 0,
        dodoPaymentId: payment_id,
        idempotencyKey: `payment_failed_${payment_id}`,
        description: `Payment failed: ${failure_reason || "Unknown reason"}`,
        metadata: {
            webhookPayload,
            failureReason: failure_reason,
            subscriptionId: subscription_id,
        },
    });

    console.log(`[Webhook] Payment failed transaction recorded for user ${userId}`);
}

/**
 * Extract event data from payload
 * Handles both nested (data field) and flattened structures
 */
function extractEventData(payload: UnsafeUnwrapWebhookEvent): Record<string, any> {
    // If there's a nested data field, use it; otherwise use payload directly
    if (payload.data && typeof payload.data === 'object') {
        return payload.data;
    }
    // Payload is flattened - extract relevant fields
    return payload;
}

/**
 * Process Dodo webhook payload
 * Called from the Better Auth adapter's onPayload callback
 * Signature verification is handled by the adapter
 *
 * IMPORTANT: Full webhook payload is passed to handlers for metadata storage.
 * This enables debugging payment issues by inspecting transaction.metadata.webhookPayload
 */
export async function processWebhook(payload: UnsafeUnwrapWebhookEvent): Promise<void> {
    // The adapter may send `event_type`; direct webhooks send `type`
    const eventType = (payload as any).type || (payload as any).event_type;

    // Log event type (not full payload in production for security)
    console.log(`[Webhook] Processing event: ${eventType}`);

    // Extract data from nested or flattened structure
    const data = extractEventData(payload);

    // Convert payload to plain object for storage (remove any circular refs)
    const webhookPayload = JSON.parse(JSON.stringify(payload));

    switch (eventType) {
        // ============================================
        // SUBSCRIPTION EVENTS (update state only, NO transactions)
        // ============================================
        case "subscription.active":
            await handleSubscriptionActive(data as SubscriptionActiveWebhookEvent.Data, webhookPayload);
            break;

        case "subscription.updated":
            await handleSubscriptionUpdated(data as SubscriptionUpdatedWebhookEvent.Data);
            break;

        case "subscription.renewed":
            await handleSubscriptionRenewed(data as SubscriptionRenewedWebhookEvent.Data, webhookPayload);
            break;

        case "subscription.cancelled":
            await handleSubscriptionCancelled(data as SubscriptionCancelledWebhookEvent.Data);
            break;

        case "subscription.on_hold":
            await handleSubscriptionOnHold(data as SubscriptionOnHoldWebhookEvent.Data);
            break;

        // ============================================
        // PAYMENT EVENTS (create transactions, credit tokens)
        // ============================================
        case "payment.succeeded":
            await handlePaymentSucceeded(data as PaymentSucceededWebhookEvent.Data, webhookPayload);
            break;

        case "payment.failed":
            await handlePaymentFailed(data as PaymentFailedWebhookEvent.Data, webhookPayload);
            break;

        case "payment.processing":
        case "payment.cancelled":
            // Log but don't require action
            console.log(`[Webhook] Received ${eventType} event, no action needed`);
            break;

        default:
            console.log(`[Webhook] Unhandled event type: ${eventType}`);
    }
}
