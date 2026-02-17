/**
 * Token operation types
 * Used by TokenService for crediting/debiting tokens
 */
export type TokenCreditSource = "subscription" | "topup" | "free_trial";

export interface TokenDeductionMetadata {
    projectId?: string;
    messageId?: string;
}
