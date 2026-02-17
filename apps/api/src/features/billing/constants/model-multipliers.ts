/**
 * Model multipliers for normalized token pricing
 *
 * All costs normalized to Claude Sonnet 4 baseline (1.0x multiplier).
 * These multipliers convert raw API tokens to normalized billing tokens.
 *
 * Formula: normalizedTokens = rawTokens * multiplier
 *
 * Example:
 * - 1M tokens on Claude Sonnet 4 = 1M normalized tokens (baseline)
 * - 1M tokens on Claude Opus 4 = 5M normalized tokens (5x more expensive)
 * - 1M tokens on Gemini Flash = ~33K normalized tokens (30x cheaper)
 */

export interface ModelMultiplier {
    input: number;
    output: number;
    cacheRead: number;
    cacheWrite: number;
}

export const MODEL_MULTIPLIERS: Record<string, ModelMultiplier> = {
    // ============================================
    // Anthropic Models (baseline: claude-sonnet-4 @ $3/$15 per 1M tokens)
    // ============================================
    "anthropic/claude-sonnet-4": {
        input: 1.0,
        output: 1.0,
        cacheRead: 0.1,
        cacheWrite: 1.25,
    },
    "anthropic/claude-sonnet-4-20250514": {
        input: 1.0,
        output: 1.0,
        cacheRead: 0.1,
        cacheWrite: 1.25,
    },
    // Claude Sonnet 4.5: $3/$15 per 1M tokens (same as Sonnet 4)
    "anthropic/claude-sonnet-4.5": {
        input: 1.0,
        output: 1.0,
        cacheRead: 0.1,
        cacheWrite: 1.25,
    },
    "anthropic/claude-sonnet-4-5-20250514": {
        input: 1.0,
        output: 1.0,
        cacheRead: 0.1,
        cacheWrite: 1.25,
    },
    "anthropic/claude-opus-4": {
        input: 5.0,
        output: 5.0,
        cacheRead: 0.5,
        cacheWrite: 6.25,
    },
    "anthropic/claude-opus-4-20250514": {
        input: 5.0,
        output: 5.0,
        cacheRead: 0.5,
        cacheWrite: 6.25,
    },
    "anthropic/claude-3-5-haiku-20241022": {
        input: 0.267,
        output: 0.267,
        cacheRead: 0.027,
        cacheWrite: 0.334,
    },
    "anthropic/claude-haiku-3.5": {
        input: 0.267,
        output: 0.267,
        cacheRead: 0.027,
        cacheWrite: 0.334,
    },
    // Claude Haiku 4.5: $1/$5 per 1M tokens
    // Multiplier: input = 1/3 = 0.333, output = 5/15 = 0.333
    "anthropic/claude-haiku-4.5": {
        input: 0.333,
        output: 0.333,
        cacheRead: 0.033,  // $0.10/$3 = 0.033
        cacheWrite: 0.417, // $1.25/$3 = 0.417
    },
    "anthropic/claude-haiku-4-5-20251001": {
        input: 0.333,
        output: 0.333,
        cacheRead: 0.033,
        cacheWrite: 0.417,
    },

    // ============================================
    // Google Models
    // ============================================
    "google/gemini-2.0-flash": {
        input: 0.033,
        output: 0.027,
        cacheRead: 0.003,
        cacheWrite: 0.033,
    },
    "google/gemini-2.0-flash-exp": {
        input: 0.033,
        output: 0.027,
        cacheRead: 0.003,
        cacheWrite: 0.033,
    },
    "google/gemini-1.5-pro": {
        input: 0.417,
        output: 0.333,
        cacheRead: 0.042,
        cacheWrite: 0.52,
    },
    "google/gemini-1.5-flash": {
        input: 0.025,
        output: 0.02,
        cacheRead: 0.003,
        cacheWrite: 0.025,
    },
    // Gemini 2.5 Flash: $0.30/$2.50 per 1M tokens
    // Multiplier: input = 0.3/3 = 0.1, output = 2.5/15 = 0.167
    "google/gemini-2.5-flash": {
        input: 0.1,
        output: 0.167,
        cacheRead: 0.01,   // 10% of input
        cacheWrite: 0.1,
    },
    // Gemini 2.5 Flash-Lite: $0.10/$0.40 per 1M tokens
    // Multiplier: input = 0.1/3 = 0.033, output = 0.4/15 = 0.027
    "google/gemini-2.5-flash-lite": {
        input: 0.033,
        output: 0.027,
        cacheRead: 0.003,
        cacheWrite: 0.033,
    },
    // Gemini 3 Pro Preview: $2/$12 per 1M tokens
    // Multiplier: input = 2/3 = 0.667, output = 12/15 = 0.8
    "google/gemini-3-pro-preview": {
        input: 0.667,
        output: 0.8,
        cacheRead: 0.067,  // 10% of input
        cacheWrite: 0.667,
    },
    // Gemini 3 Flash: Pricing similar to 2.5 Flash (estimated)
    "google/gemini-3-flash": {
        input: 0.1,
        output: 0.167,
        cacheRead: 0.01,
        cacheWrite: 0.1,
    },

    // ============================================
    // OpenAI Models
    // ============================================
    "openai/gpt-4o": {
        input: 0.833,
        output: 0.667,
        cacheRead: 0.417,
        cacheWrite: 0.833,
    },
    "openai/gpt-4o-2024-11-20": {
        input: 0.833,
        output: 0.667,
        cacheRead: 0.417,
        cacheWrite: 0.833,
    },
    "openai/gpt-4o-mini": {
        input: 0.05,
        output: 0.04,
        cacheRead: 0.025,
        cacheWrite: 0.05,
    },
    "openai/gpt-4o-mini-2024-07-18": {
        input: 0.05,
        output: 0.04,
        cacheRead: 0.025,
        cacheWrite: 0.05,
    },
    "openai/o1": {
        input: 5.0,
        output: 5.0,
        cacheRead: 2.5,
        cacheWrite: 5.0,
    },
    "openai/o1-mini": {
        input: 1.0,
        output: 1.33,
        cacheRead: 0.5,
        cacheWrite: 1.0,
    },

    // ============================================
    // Qwen Models
    // ============================================
    // Qwen3 Coder: $0.22/$1.80 per 1M tokens
    // Multiplier: input = 0.22/3 = 0.073, output = 1.8/15 = 0.12
    "qwen/qwen3-coder": {
        input: 0.073,
        output: 0.12,
        cacheRead: 0.015,  // ~20% of input (implicit cache)
        cacheWrite: 0.073,
    },
    "qwen/qwen3-coder:exacto": {
        input: 0.073,
        output: 0.063,  // exacto output: $0.95/15 = 0.063
        cacheRead: 0.015,
        cacheWrite: 0.073,
    },
    "qwen/qwen3-coder:free": {
        input: 0.0,
        output: 0.0,
        cacheRead: 0.0,
        cacheWrite: 0.0,
    },

    // ============================================
    // xAI Grok Models (estimated similar to GPT-4o tier)
    // ============================================
    "xai/grok-4-fast-non-reasoning": {
        input: 0.833,
        output: 0.667,
        cacheRead: 0.417,
        cacheWrite: 0.833,
    },

    // ============================================
    // Vercel v0 Model (estimated)
    // ============================================
    "vercel/v0-1.5-md": {
        input: 1.0,
        output: 1.0,
        cacheRead: 0.1,
        cacheWrite: 1.0,
    },

    // ============================================
    // Default fallback (Claude Sonnet baseline)
    // ============================================
    default: {
        input: 1.0,
        output: 1.0,
        cacheRead: 0.1,
        cacheWrite: 1.25,
    },
} as const;

/**
 * Token usage breakdown from AI SDK
 */
export interface TokenUsage {
    promptTokens: number;
    completionTokens: number;
    cacheReadTokens?: number;
    cacheWriteTokens?: number;
}

/**
 * Result of normalized token calculation
 */
export interface NormalizedTokenResult {
    /** Total normalized tokens for billing */
    normalizedTokens: number;
    /** Breakdown by token type */
    breakdown: {
        input: number;
        output: number;
        cacheRead: number;
        cacheWrite: number;
    };
    /** Original raw token count */
    rawTokens: number;
    /** Multiplier used for calculation */
    multiplier: ModelMultiplier;
    /** Model ID used */
    modelId: string;
}

/**
 * Get multiplier for a model, with fallback to default
 */
export function getModelMultiplier(modelId: string): ModelMultiplier {
    // Try exact match first
    const exactMatch = MODEL_MULTIPLIERS[modelId];
    if (exactMatch) {
        return exactMatch;
    }

    // Try matching by model family (e.g., "anthropic/claude-sonnet" matches "anthropic/claude-sonnet-4-*")
    const normalizedId = modelId.toLowerCase();

    // Check for partial matches
    for (const [key, multiplier] of Object.entries(MODEL_MULTIPLIERS)) {
        if (key === "default") continue;
        const keyPrefix = key.toLowerCase().split("-")[0];
        if (keyPrefix && normalizedId.includes(keyPrefix)) {
            return multiplier;
        }
    }

    // Return default - guaranteed to exist
    return MODEL_MULTIPLIERS.default!;
}

/**
 * Calculate normalized tokens from raw usage for a single model
 *
 * @param modelId - The model identifier (e.g., "anthropic/claude-sonnet-4")
 * @param usage - Token usage from AI SDK
 * @returns Normalized token result with breakdown
 */
export function calculateNormalizedTokens(
    modelId: string,
    usage: TokenUsage
): NormalizedTokenResult {
    const multiplier = getModelMultiplier(modelId);

    // Calculate each component
    const cachedInput = usage.cacheReadTokens ?? 0;
    const cacheWrite = usage.cacheWriteTokens ?? 0;

    // Regular input = prompt tokens minus cached portions
    const regularInput = Math.max(0, usage.promptTokens - cachedInput - cacheWrite);

    const breakdown = {
        input: Math.ceil(regularInput * multiplier.input),
        output: Math.ceil(usage.completionTokens * multiplier.output),
        cacheRead: Math.ceil(cachedInput * multiplier.cacheRead),
        cacheWrite: Math.ceil(cacheWrite * multiplier.cacheWrite),
    };

    const normalizedTokens =
        breakdown.input + breakdown.output + breakdown.cacheRead + breakdown.cacheWrite;

    const rawTokens = usage.promptTokens + usage.completionTokens;

    return {
        normalizedTokens,
        breakdown,
        rawTokens,
        multiplier,
        modelId,
    };
}

/**
 * Aggregate usage data per model
 */
export interface ModelUsageData {
    promptTokens: number;
    completionTokens: number;
    cacheReadTokens: number;
    cacheWriteTokens: number;
}

/**
 * Aggregate normalized tokens from multiple model usages
 *
 * @param usageByModel - Map of model ID to usage data
 * @returns Total normalized tokens and per-model breakdown
 */
export function aggregateNormalizedTokens(
    usageByModel: Record<string, ModelUsageData>
): {
    total: number;
    byModel: Record<string, NormalizedTokenResult>;
} {
    let total = 0;
    const byModel: Record<string, NormalizedTokenResult> = {};

    for (const [modelId, usage] of Object.entries(usageByModel)) {
        const result = calculateNormalizedTokens(modelId, {
            promptTokens: usage.promptTokens,
            completionTokens: usage.completionTokens,
            cacheReadTokens: usage.cacheReadTokens,
            cacheWriteTokens: usage.cacheWriteTokens,
        });

        total += result.normalizedTokens;
        byModel[modelId] = result;
    }
    return { total, byModel };
}

/**
 * Get effective token cost ratio compared to baseline
 *
 * @param modelId - The model identifier
 * @returns Average multiplier (mean of input/output) for display purposes
 */
export function getEffectiveCostRatio(modelId: string): number {
    const multiplier = getModelMultiplier(modelId);
    return (multiplier.input + multiplier.output) / 2;
}
