import { db } from "@/lib/db";
import { userConfig, transactions } from "@/lib/schema";
import { eq, sql } from "drizzle-orm";
import { BILLING_CONFIG } from "./billing.service";
import type { TokenCreditSource, TokenDeductionMetadata } from "../billing.types";

export const MIN_TOKENS_REQUIRED = 1000;

/**
 * Result of an idempotent token credit operation
 */
export interface IdempotentCreditResult {
    balanceBefore: number;
    balanceAfter: number;
    tokensAdded: number;
    alreadyProcessed: boolean;
}

/**
 * TokenService - Manages user token balances
 * Single source of truth for token operations
 */
export class TokenService {
    /**
     * Get user's current token balance
     */
    static async getBalance(userId: string): Promise<number> {
        const config = await this.getUserConfig(userId);
        return config?.tokenBalance ?? 0;
    }

    /**
     * Check if user has sufficient tokens for a request
     * @param userId - The user ID
     * @param minRequired - Minimum tokens required (default: 1)
     */
    static async hasSufficientTokens(userId: string, minRequired: number = 1): Promise<boolean> {
        const balance = await this.getBalance(userId);
        return balance >= minRequired;
    }

    /**
     * Deduct tokens after agent usage
     * @returns New balance after deduction
     * @throws Error if insufficient tokens
     */
    static async deductTokens(
        userId: string,
        tokensUsed: number,
        metadata?: TokenDeductionMetadata
    ): Promise<number> {
        if (tokensUsed <= 0) {
            return this.getBalance(userId);
        }

        // Atomic deduction with balance check
        const result = await db
            .update(userConfig)
            .set({
                tokenBalance: sql`GREATEST(${userConfig.tokenBalance} - ${tokensUsed}, 0)`,
            })
            .where(eq(userConfig.userId, userId))
            .returning({ tokenBalance: userConfig.tokenBalance });

        if (!result?.[0]) {
            console.error(`[TokenService] Failed to deduct tokens for user ${userId}`);
            return 0;
        }

        const newBalance = result[0].tokenBalance;

        console.log(
            `[TokenService] Deducted ${tokensUsed} tokens from user ${userId}. New balance: ${newBalance}`,
            metadata
        );

        return newBalance;
    }

    /**
     * Credit tokens to user's balance
     * @param userId - The user ID
     * @param tokens - Number of tokens to credit
     * @param source - Source of the credit (subscription, topup, free_trial)
     * @returns Object with balanceBefore, balanceAfter, and tokensAdded
     */
    static async creditTokens(
        userId: string,
        tokens: number,
        source: TokenCreditSource
    ): Promise<{ balanceBefore: number; balanceAfter: number; tokensAdded: number }> {
        if (tokens <= 0) {
            const currentBalance = await this.getBalance(userId);
            return { balanceBefore: currentBalance, balanceAfter: currentBalance, tokensAdded: 0 };
        }

        // Get balance before credit
        const balanceBefore = await this.getBalance(userId);

        // Atomic credit operation
        const result = await db
            .update(userConfig)
            .set({
                tokenBalance: sql`${userConfig.tokenBalance} + ${tokens}`,
            })
            .where(eq(userConfig.userId, userId))
            .returning({ tokenBalance: userConfig.tokenBalance });

        if (!result?.[0]) {
            console.error(`[TokenService] Failed to credit tokens for user ${userId}`);
            return { balanceBefore, balanceAfter: balanceBefore, tokensAdded: 0 };
        }

        const balanceAfter = result[0].tokenBalance;

        console.log(
            `[TokenService] Credited ${tokens} tokens to user ${userId} (source: ${source}). Balance: ${balanceBefore} -> ${balanceAfter}`
        );

        return { balanceBefore, balanceAfter, tokensAdded: tokens };
    }

    /**
     * Check if user's balance is below the low threshold
     */
    static async isLowBalance(userId: string): Promise<boolean> {
        const balance = await this.getBalance(userId);
        return balance < BILLING_CONFIG.LOW_TOKEN_THRESHOLD;
    }

    /**
     * Credit tokens with idempotency protection
     * Prevents duplicate credits when webhooks are retried
     *
     * @param userId - The user ID
     * @param tokens - Number of tokens to credit
     * @param source - Source of the credit
     * @param idempotencyKey - Unique key for this operation (e.g., "upgrade_sub123_pay456")
     * @returns Object with balance info and whether already processed
     */
    static async creditTokensIdempotent(
        userId: string,
        tokens: number,
        source: TokenCreditSource,
        idempotencyKey: string
    ): Promise<IdempotentCreditResult> {
        // Check if already processed by looking for existing transaction
        const existingTx = await db
            .select({
                balanceBefore: transactions.balanceBefore,
                balanceAfter: transactions.balanceAfter,
                tokensChanged: transactions.tokensChanged,
            })
            .from(transactions)
            .where(eq(transactions.idempotencyKey, idempotencyKey))
            .limit(1);

        const existing = existingTx[0];
        if (existing) {
            console.log(`[TokenService] Idempotent credit already processed: ${idempotencyKey}`);
            return {
                balanceBefore: existing.balanceBefore ?? 0,
                balanceAfter: existing.balanceAfter ?? 0,
                tokensAdded: existing.tokensChanged,
                alreadyProcessed: true,
            };
        }

        // Process credit normally
        const result = await this.creditTokens(userId, tokens, source);

        return {
            ...result,
            alreadyProcessed: false,
        };
    }

    /**
     * Get user config, returns null if not found
     */
    private static async getUserConfig(userId: string) {
        const [config] = await db
            .select()
            .from(userConfig)
            .where(eq(userConfig.userId, userId))
            .limit(1);

        return config || null;
    }
}
