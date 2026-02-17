import type { Context, Next } from "hono";
import { TokenService } from "../services/token.service";

/**
 * Check if billing is enabled
 *
 * When BILLING_ENABLED is 'false' or not set, billing operations are bypassed.
 * This enables open-source mode where users provide their own API keys.
 *
 * @returns true if billing is enabled, false otherwise
 */
export function isBillingEnabled(): boolean {
    const enabled = process.env.BILLING_ENABLED;
    // Billing is enabled by default, only disabled when explicitly set to 'false'
    return enabled !== "false";
}

/**
 * Middleware that returns early when billing is disabled
 *
 * Use this on billing routes that should be skipped in open-source mode.
 * Returns a JSON response indicating billing is disabled.
 */
export async function billingGuardMiddleware(ctx: Context, next: Next) {
    if (!isBillingEnabled()) {
        return ctx.json(
            {
                billingEnabled: false,
                message: "Billing is disabled. Using open-source mode.",
            },
            200
        );
    }
    return next();
}

/**
 * Get effective token balance for a user
 *
 * When billing is disabled, returns Infinity (unlimited tokens).
 * When billing is enabled, returns actual balance from database.
 *
 * @param userId - The user ID
 * @returns Token balance (Infinity when billing disabled)
 */
export async function getEffectiveBalance(userId: string): Promise<number> {
    if (!isBillingEnabled()) {
        return Infinity;
    }
    return TokenService.getBalance(userId);
}

/**
 * Check if user has sufficient tokens for an operation
 *
 * When billing is disabled, always returns true.
 * When billing is enabled, checks actual balance.
 *
 * @param userId - The user ID
 * @param minRequired - Minimum tokens required (default: 1)
 * @returns true if user can proceed, false otherwise
 */
export async function hasSufficientTokens(
    userId: string,
    minRequired: number = 1
): Promise<boolean> {
    if (!isBillingEnabled()) {
        return true;
    }
    return TokenService.hasSufficientTokens(userId, minRequired);
}

/**
 * Response type for billing status when disabled
 */
export interface BillingDisabledStatus {
    billingEnabled: false;
    tokenBalance: number; // Infinity serialized as large number
    subscription: null;
    canPurchaseTopup: false;
    isLowBalance: false;
}

/**
 * Get billing status stub for disabled billing
 *
 * Returns a status object indicating unlimited resources
 */
export function getDisabledBillingStatus(): BillingDisabledStatus {
    return {
        billingEnabled: false,
        tokenBalance: Number.MAX_SAFE_INTEGER, // Represent "unlimited"
        subscription: null,
        canPurchaseTopup: false,
        isLowBalance: false,
    };
}
