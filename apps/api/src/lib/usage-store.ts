import type { LanguageModelUsage } from "ai";
import { fetchModels } from "tokenlens";
import type { ModelCatalog } from "tokenlens";
import { getTokenCosts, getContext } from "tokenlens/helpers";
import {
    aggregateNormalizedTokens,
    type NormalizedTokenResult,
} from "@/features/billing/constants/model-multipliers";

/**
 * Entry for a single usage record from an agent step
 */
export interface ModelUsageEntry {
    modelId: string;
    agentName: string;
    usage: LanguageModelUsage;
    timestamp: number;
}

/**
 * Cost breakdown per model
 */
export interface ModelCostBreakdown {
    modelId: string;
    inputTokens: number;
    outputTokens: number;
    reasoningTokens: number;
    cachedInputTokens: number;
    totalTokens: number;
    inputUSD: number;
    outputUSD: number;
    reasoningUSD: number;
    cacheReadUSD: number;
    cacheWriteUSD: number;
    totalUSD: number;
    cacheReadTokens: number;
    cacheWriteTokens: number;
}

/**
 * Cost breakdown in USD
 */
export interface CostUSD {
    inputUSD: number;
    outputUSD: number;
    reasoningUSD: number;
    cacheReadUSD: number;
    cacheWriteUSD: number;
    totalUSD: number;
}

/**
 * Context window information (for future use)
 */
export interface ContextInfo {
    inputMax?: number;
    outputMax?: number;
    totalMax?: number;
    combinedMax?: number;
}

/**
 * Aggregated usage across all agents and models
 * Matches frontend AppUsage structure for the Context component
 */
export interface AggregatedUsage {
    // Token counts (flat structure for frontend compatibility)
    inputTokens: number;
    outputTokens: number;
    reasoningTokens: number;
    cachedInputTokens: number;
    totalTokens: number;
    inputTokenDetails: {
        cacheReadTokens: number;
        cacheWriteTokens: number;
    };

    // Cost breakdown in USD
    costUSD: CostUSD;

    // Context window info (optional, for future use)
    context?: ContextInfo;

    // Breakdown by model (additional detail)
    byModel: Record<string, ModelCostBreakdown>;

    // Breakdown by agent (additional detail)
    byAgent: Record<string, {
        inputTokens: number;
        outputTokens: number;
        totalTokens: number;
        costUSD: number;
    }>;
}

/**
 * Normalize AI SDK usage format to tokenlens format
 * AI SDK: { inputTokens, outputTokens, totalTokens, reasoningTokens, cachedInputTokens }
 * tokenlens: { prompt_tokens, completion_tokens, reasoning_tokens, cached_tokens }
 */
function normalizeUsageForTokenlens(usage: LanguageModelUsage) {
    return {
        prompt_tokens: usage.inputTokens || 0,
        completion_tokens: usage.outputTokens || 0,
        reasoning_tokens: usage.reasoningTokens || 0,
        cached_tokens: usage.cachedInputTokens || 0,
    };
}

/**
 * UsageStore - Shared store for tracking token usage across all agents
 * 
 * Pass this in AgentContext to allow all agents to record their usage.
 * After agent execution, call aggregate() to get total usage with costs.
 */
export class UsageStore {
    private entries: ModelUsageEntry[] = [];
    private providers: ModelCatalog | null = null;
    private initialized = false;

    /**
     * Initialize the store by fetching model data from tokenlens
     * Call this once before using the store
     */
    async initialize(): Promise<void> {
        if (this.initialized) return;

        try {
            this.providers = await fetchModels();
            this.initialized = true;
        } catch (error) {
            console.error("[UsageStore] Failed to fetch models from tokenlens:", error);
            // Continue without cost calculation - will return 0 costs
            this.initialized = true;
        }
    }

    /**
     * Record usage from an agent step
     * @param modelId - The model ID in format "provider/model" (e.g., "anthropic/claude-sonnet-4.5")
     * @param agentName - Name of the agent that generated this usage
     * @param usage - Usage data from AI SDK
     */
    record(modelId: string, agentName: string, usage: LanguageModelUsage): void {
        if (!usage) return;

        this.entries.push({
            modelId,
            agentName,
            usage,
            timestamp: Date.now(),
        });
    }

    /**
     * Get all recorded entries
     */
    getEntries(): ModelUsageEntry[] {
        return [...this.entries];
    }

    /**
     * Clear all entries (useful for testing or resetting)
     */
    clear(): void {
        this.entries = [];
    }

    /**
     * Calculate cost for a specific model's usage
     */
    private calculateModelCost(modelId: string, usage: LanguageModelUsage): CostUSD {
        const zeroCost: CostUSD = {
            inputUSD: 0,
            outputUSD: 0,
            reasoningUSD: 0,
            cacheReadUSD: 0,
            cacheWriteUSD: 0,
            totalUSD: 0,
        };

        if (!this.providers) {
            return zeroCost;
        }

        try {
            const normalizedUsage = normalizeUsageForTokenlens(usage);
            const costs = getTokenCosts({
                modelId,
                usage: normalizedUsage,
                providers: this.providers!,
            });

            return {
                inputUSD: costs.inputUSD || 0,
                outputUSD: costs.outputUSD || 0,
                reasoningUSD: costs.reasoningUSD || 0,
                cacheReadUSD: costs.cacheReadUSD || 0,
                cacheWriteUSD: costs.cacheWriteUSD || 0,
                totalUSD: costs.totalUSD || 0,
            };
        } catch (error) {
            console.warn(`[UsageStore] Failed to calculate cost for model ${modelId}:`, error);
            return zeroCost;
        }
    }

    /**
     * Get context window info for a model from tokenlens
     */
    private getModelContext(modelId: string): ContextInfo | undefined {
        if (!this.providers) {
            return undefined;
        }

        try {
            const ctx = getContext({ modelId, providers: this.providers! });

            return {
                inputMax: ctx.inputMax,
                outputMax: ctx.outputMax,
                totalMax: ctx.totalMax,
                combinedMax: ctx.totalMax, // alias for compatibility
            };
        } catch (error) {
            console.warn(`[UsageStore] Failed to get context for model ${modelId}:`, error);
            return undefined;
        }
    }

    /**
     * Aggregate all usage entries and calculate costs
     * @returns Aggregated usage with costs broken down by model and agent
     */
    aggregate(): AggregatedUsage {
        const result: AggregatedUsage = {
            inputTokens: 0,
            outputTokens: 0,
            reasoningTokens: 0,
            cachedInputTokens: 0,
            totalTokens: 0,
            inputTokenDetails: {
                cacheReadTokens: 0,
                cacheWriteTokens: 0,
            },
            costUSD: {
                inputUSD: 0,
                outputUSD: 0,
                reasoningUSD: 0,
                cacheReadUSD: 0,
                cacheWriteUSD: 0,
                totalUSD: 0,
            },
            byModel: {},
            byAgent: {},
        };

        // Group entries by model and agent
        const modelUsage: Record<string, LanguageModelUsage> = {};
        const agentUsage: Record<string, { usage: LanguageModelUsage; models: Set<string> }> = {};

        for (const entry of this.entries) {
            const { modelId, agentName, usage } = entry;

            // Aggregate by model
            if (!modelUsage[modelId]) {
                modelUsage[modelId] = {
                    inputTokens: 0,
                    inputTokenDetails: {
                        noCacheTokens: 0,
                        cacheReadTokens: 0,
                        cacheWriteTokens: 0,
                    },
                    outputTokens: 0,
                    outputTokenDetails: {
                        textTokens: 0,
                        reasoningTokens: 0,
                    },
                    totalTokens: 0,
                    reasoningTokens: 0,
                    cachedInputTokens: 0,
                };
            }
            modelUsage[modelId].inputTokens! += usage.inputTokens || 0;
            modelUsage[modelId].outputTokens! += usage.outputTokens || 0;
            modelUsage[modelId].totalTokens! += usage.totalTokens || 0;
            modelUsage[modelId].reasoningTokens! += usage.reasoningTokens || 0;
            modelUsage[modelId].cachedInputTokens! += usage.cachedInputTokens || 0;
            modelUsage[modelId].inputTokenDetails.cacheWriteTokens! += usage.inputTokenDetails.cacheWriteTokens || 0;
            modelUsage[modelId].inputTokenDetails.cacheReadTokens! += usage.inputTokenDetails.cacheReadTokens || 0;

            // Aggregate by agent
            if (!agentUsage[agentName]) {
                agentUsage[agentName] = {
                    usage: {
                        inputTokens: 0,
                        inputTokenDetails: {
                            noCacheTokens: 0,
                            cacheReadTokens: 0,
                            cacheWriteTokens: 0,
                        },
                        outputTokens: 0,
                        outputTokenDetails: {
                            textTokens: 0,
                            reasoningTokens: 0,
                        },
                        totalTokens: 0,
                        reasoningTokens: 0,
                        cachedInputTokens: 0,
                    },
                    models: new Set(),
                };
            }
            agentUsage[agentName].usage.inputTokens! += usage.inputTokens || 0;
            agentUsage[agentName].usage.outputTokens! += usage.outputTokens || 0;
            agentUsage[agentName].usage.totalTokens! += usage.totalTokens || 0;
            agentUsage[agentName].usage.inputTokenDetails.cacheWriteTokens! += usage.inputTokenDetails.cacheWriteTokens || 0;
            agentUsage[agentName].usage.inputTokenDetails.cacheReadTokens! += usage.inputTokenDetails.cacheReadTokens || 0;

            agentUsage[agentName].models.add(modelId);

            // Add to totals
            result.inputTokens += usage.inputTokens || 0;
            result.outputTokens += usage.outputTokens || 0;
            result.reasoningTokens += usage.reasoningTokens || 0;
            result.cachedInputTokens += usage.cachedInputTokens || 0;
            result.totalTokens += usage.totalTokens || 0;

            if (usage.inputTokenDetails) {
                result.inputTokenDetails.cacheReadTokens += usage.inputTokenDetails.cacheReadTokens || 0;
                result.inputTokenDetails.cacheWriteTokens += usage.inputTokenDetails.cacheWriteTokens || 0;
            }
        }

        // Calculate costs per model and aggregate total costs
        // Also track context info - use the most restrictive (smallest) context window
        let smallestContext: ContextInfo | undefined;

        for (const [modelId, usage] of Object.entries(modelUsage)) {
            const costs = this.calculateModelCost(modelId, usage);

            result.byModel[modelId] = {
                modelId,
                inputTokens: usage.inputTokens || 0,
                outputTokens: usage.outputTokens || 0,
                reasoningTokens: usage.reasoningTokens || 0,
                cachedInputTokens: usage.cachedInputTokens || 0,
                totalTokens: usage.totalTokens || 0,
                cacheReadTokens: usage.inputTokenDetails?.cacheReadTokens || 0,
                cacheWriteTokens: usage.inputTokenDetails?.cacheWriteTokens || 0,
                ...costs,
            };

            // Aggregate costs
            result.costUSD.inputUSD += costs.inputUSD;
            result.costUSD.outputUSD += costs.outputUSD;
            result.costUSD.reasoningUSD += costs.reasoningUSD;
            result.costUSD.cacheReadUSD += costs.cacheReadUSD;
            result.costUSD.cacheWriteUSD += costs.cacheWriteUSD;
            result.costUSD.totalUSD += costs.totalUSD;

            // Get context info for this model and keep the most restrictive
            const modelContext = this.getModelContext(modelId);
            if (modelContext) {
                if (!smallestContext) {
                    smallestContext = modelContext;
                } else {
                    // Use the smaller context window (more restrictive)
                    const currentMax = smallestContext.totalMax ?? smallestContext.inputMax ?? Infinity;
                    const newMax = modelContext.totalMax ?? modelContext.inputMax ?? Infinity;
                    if (newMax < currentMax) {
                        smallestContext = modelContext;
                    }
                }
            }
        }

        // Set the context info (most restrictive across all models used)
        result.context = smallestContext;

        // Calculate costs per agent (sum of their models' costs)
        for (const [agentName, data] of Object.entries(agentUsage)) {
            let agentCostUSD = 0;

            // Calculate cost for this agent's usage
            const agentEntries = this.entries.filter(e => e.agentName === agentName);
            for (const entry of agentEntries) {
                const costs = this.calculateModelCost(entry.modelId, entry.usage);
                agentCostUSD += costs.totalUSD;
            }

            result.byAgent[agentName] = {
                inputTokens: data.usage.inputTokens || 0,
                outputTokens: data.usage.outputTokens || 0,
                totalTokens: data.usage.totalTokens || 0,
                costUSD: agentCostUSD,
            };
        }

        return result;
    }

    /**
     * Get a summary string for logging
     */
    getSummary(): string {
        const agg = this.aggregate();
        const lines = [
            `📊 Usage Summary:`,
            `   Total Tokens: ${agg.totalTokens.toLocaleString()} (in: ${agg.inputTokens.toLocaleString()}, out: ${agg.outputTokens.toLocaleString()})`,
            `   Reasoning Tokens: ${agg.reasoningTokens.toLocaleString()}`,
            `   Cached Input Tokens: ${agg.cachedInputTokens.toLocaleString()}`,
            `   Total Cost: $${agg.costUSD.totalUSD.toFixed(4)}`,
            `   By Model:`,
        ];

        for (const [modelId, data] of Object.entries(agg.byModel)) {
            lines.push(`     - ${modelId}: ${data.totalTokens.toLocaleString()} tokens, $${data.totalUSD.toFixed(4)}`);
        }

        lines.push(`   By Agent:`);
        for (const [agentName, data] of Object.entries(agg.byAgent)) {
            lines.push(`     - ${agentName}: ${data.totalTokens.toLocaleString()} tokens, $${data.costUSD.toFixed(4)}`);
        }

        return lines.join('\n');
    }

    /**
     * Calculate normalized tokens for billing using model multipliers
     *
     * This method converts raw API tokens to normalized billing tokens,
     * where all costs are relative to Claude Sonnet 4 baseline (1.0x).
     *
     * @returns Total normalized tokens and breakdown by model
     */
    getNormalizedTokens(): {
        total: number;
        byModel: Record<string, NormalizedTokenResult>;
        rawTotal: number;
    } {
        // Build usage data per model from entries
        const usageByModel: Record<
            string,
            {
                promptTokens: number;
                completionTokens: number;
                cacheReadTokens: number;
                cacheWriteTokens: number;
            }
        > = {};

        for (const entry of this.entries) {
            const { modelId, usage } = entry;

            if (!usageByModel[modelId]) {
                usageByModel[modelId] = {
                    promptTokens: 0,
                    completionTokens: 0,
                    cacheReadTokens: 0,
                    cacheWriteTokens: 0,
                };
            }

            usageByModel[modelId].promptTokens += usage.inputTokens || 0;
            usageByModel[modelId].completionTokens += usage.outputTokens || 0;
            usageByModel[modelId].cacheReadTokens += usage.inputTokenDetails?.cacheReadTokens || 0;
            usageByModel[modelId].cacheWriteTokens += usage.inputTokenDetails?.cacheWriteTokens || 0;
        }

        const result = aggregateNormalizedTokens(usageByModel);

        // Calculate raw total for comparison
        let rawTotal = 0;
        for (const entry of this.entries) {
            rawTotal += (entry.usage.inputTokens || 0) + (entry.usage.outputTokens || 0);
        }

        return {
            total: result.total,
            byModel: result.byModel,
            rawTotal,
        };
    }
}

/**
 * Create a new UsageStore instance
 * Remember to call initialize() before using
 */
export function createUsageStore(): UsageStore {
    return new UsageStore();
}
