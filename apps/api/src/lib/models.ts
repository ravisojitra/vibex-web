import { anthropic } from "@ai-sdk/anthropic";
import { openai } from "@ai-sdk/openai";

import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { createRetryable } from "ai-retry";
import { gateway } from "@ai-sdk/gateway"
import { extractReasoningMiddleware, wrapLanguageModel } from "ai";
import { devToolsMiddleware } from '@ai-sdk/devtools';

function createOpenRouterModel(model: string) {
    return createOpenRouter({
        apiKey: process.env.OPENROUTER_API_KEY || '',
    })(model);
}

function createGoogleModel(model: string) {
    return createGoogleGenerativeAI()(model);
}
export const models = {
    openrouter: {
        haiku45: createOpenRouterModel("anthropic/claude-haiku-4.5"),
        sonnet45: createOpenRouterModel("anthropic/claude-sonnet-4.5"),
        gpt4o: createOpenRouterModel("openai/gpt-4o"),
        gpt4omini: createOpenRouterModel("openai/gpt-4o-mini"),
        gpt5: createOpenRouterModel("openai/gpt-5"),

        gpt_oss: createOpenRouterModel("openai/gpt-oss-120b:exacto"),

        gemini25pro: createOpenRouterModel("google/gemini-2.5-pro"),
        gemini25flash: createOpenRouterModel("google/gemini-2.5-flash"),
        gemini3: createOpenRouterModel("google/gemini-3-pro-preview"),

        kimi_k2_exacto: createOpenRouterModel("moonshotai/kimi-k2-0905:exacto"),
        kimi_k2_thinking: createOpenRouterModel("moonshotai/kimi-k2-thinking"),

        grok_code_fast: createOpenRouterModel("x-ai/grok-code-fast-1"),
        grok_fast: createOpenRouterModel("x-ai/grok-4.1-fast"),

        gemini_flash: createOpenRouterModel("google/gemini-2.5-flash"),

        gpt5_1: createOpenRouterModel("openai/gpt-5.1"),

        deepseek_r1: createOpenRouterModel("deepseek/deepseek-chat-v3-0324"),
        deepseek_31: createOpenRouterModel("deepseek/deepseek-chat-v3.1"),

        // Qwen Coder models (fast, for parallel search)
        qwen3_coder: createOpenRouterModel("qwen/qwen3-coder:exacto"),
        qwen3_coder_free: createOpenRouterModel("qwen/qwen3-coder:free"),
    },
    google: {
        gemini3: createGoogleModel("gemini-3-pro-preview"),
    },
    anthropic: {
        haiku45: anthropic("claude-haiku-4.5"),
        sonnet45: anthropic("claude-sonnet-4.5"),
    },
    openai: {
        gpt4o: openai("gpt-4o"),
        codex: openai("gpt-5-codex"),
        gpt5: openai("gpt-5"),
    },
    gateway: {
        sonnet45: gateway("anthropic/claude-sonnet-4.5"),
        haiku45: gateway("anthropic/claude-haiku-4.5"),
        gpt4o: gateway("openai/gpt-4o"),
        v0: gateway("vercel/v0-1.5-md"),
        gemini3_pro_preview: gateway("google/gemini-3-pro-preview"),
        gemini3_flash: gateway("google/gemini-3-flash"),
        gemini25_flash_lite: gateway("google/gemini-2.5-flash-lite"),
        grok4_fast_non_reasoning: gateway("xai/grok-4-fast-non-reasoning")
    }
}

// ============================================
// USE-CASE BASED MODEL CONFIGURATION
// ============================================

// Type-safe provider and model types derived from the models object
type Provider = keyof typeof models;

// Extract model keys for each provider
type ModelsFor<P extends Provider> = keyof typeof models[P];

// Type-safe provider + model pair (discriminated union)
// This enables autocomplete: when you type provider, model options are restricted
type ProviderModel = {
    [P in Provider]: { provider: P; model: ModelsFor<P> & string }
}[Provider];

// Helper function for type-safe model selection with autocomplete
// Usage: m('gateway', 'sonnet45') - Ctrl+Space shows available models for gateway
function m<P extends Provider>(provider: P, model: ModelsFor<P>): ProviderModel {
    return { provider, model } as ProviderModel;
}

type UseCase = 'orchestrator' | 'planner' | 'fullstack_coder' | 'ui_coder' | 'backend' | 'search' | 'sandboxInit' | 'prd';

interface ModelConfig {
    primary: ProviderModel;
    fallbacks: ProviderModel[];
    useThinkingMiddleware: boolean;
}

const USE_CASE_CONFIG: Record<UseCase, ModelConfig> = {
    orchestrator: {
        primary: m('gateway', 'haiku45'),
        fallbacks: [
            m('openrouter', 'haiku45'),
            m('anthropic', 'haiku45'),
        ],
        useThinkingMiddleware: true,
    },
    planner: {
        primary: m('gateway', 'gpt4o'),
        fallbacks: [
            m('openrouter', 'gpt4o'),
            m('openai', 'gpt4o'),
        ],
        useThinkingMiddleware: true,
    },
    fullstack_coder: {
        primary: m('gateway', "sonnet45"),
        fallbacks: [
            m('gateway', 'gemini3_pro_preview'),
            m('openrouter', 'sonnet45'),
            m('anthropic', 'sonnet45'),
        ],
        useThinkingMiddleware: true,
    },
    ui_coder: {
        primary: m('gateway', "gemini3_pro_preview"),
        fallbacks: [
            m('openrouter', 'gemini3'),
            m("gateway", "sonnet45"),
            m('openrouter', 'sonnet45'),
        ],
        useThinkingMiddleware: true,
    },
    backend: {
        primary: m('gateway', 'haiku45'),
        fallbacks: [
            m('openrouter', 'haiku45'),
            m('anthropic', 'haiku45'),
        ],
        useThinkingMiddleware: true,
    },
    search: {
        primary: m('openrouter', 'qwen3_coder'),
        fallbacks: [
            m('openrouter', 'gemini25flash'),
        ],
        useThinkingMiddleware: false,
    },
    sandboxInit: {
        primary: m('gateway', 'gemini25_flash_lite'),
        fallbacks: [
            m('anthropic', 'haiku45'),
        ],
        useThinkingMiddleware: true,
    },
    prd: {
        primary: m('gateway', 'haiku45'),
        fallbacks: [
            m('anthropic', 'haiku45'),
        ],
        useThinkingMiddleware: true,
    },
};

function resolveModel(provider: Provider, modelName: string) {
    const providerModels = models[provider] as Record<string, any>;
    if (!providerModels || !(modelName in providerModels)) {
        throw new Error(`Model ${modelName} not found for provider ${provider}`);
    }
    return providerModels[modelName];
}

function createUseCaseModel(useCase: UseCase) {
    const config = USE_CASE_CONFIG[useCase];

    const primaryModel = resolveModel(config.primary.provider, config.primary.model);
    const fallbackModels = config.fallbacks.map(fb => resolveModel(fb.provider, fb.model));

    const retryable = createRetryable({
        model: primaryModel,
        retries: fallbackModels,
        onError: (context) => {
            const { current, attempts } = context;
            console.error(
                `[AI-Retry:${useCase}] Attempt ${attempts.length} with ${current.model.provider}/${current.model.modelId} failed:`,
                current.type === 'error' ? current.error : 'Result-based retry'
            );
        },
        onRetry: (context) => {
            const { current, attempts } = context;
            console.log(
                `[AI-Retry:${useCase}] Retrying attempt ${attempts.length + 1} with model ${current.model.provider}/${current.model.modelId}...`
            );
        },
    });

    // Build middleware array - devToolsMiddleware is always applied
    const middleware = [devToolsMiddleware()];

    // Add thinking extraction middleware if enabled
    if (config.useThinkingMiddleware) {
        middleware.unshift(extractReasoningMiddleware({ tagName: 'thinking' }));
    }

    return wrapLanguageModel({
        model: retryable,
        middleware,
    });
}

// ============================================
// USE-CASE SPECIFIC MODEL EXPORTS
// ============================================

/** Orchestrator model - routes between agents */
export const orchestratorModel = createUseCaseModel('orchestrator');

/** Planner model - requirements gathering, PRD generation */
export const plannerModel = createUseCaseModel('planner');

/** Coder model - UI, components, implementation */
export const uiCoderModel = createUseCaseModel('ui_coder');

/** Fullstack model - UI, components, implementation */
export const fullstackCoderModel = createUseCaseModel('fullstack_coder');

/** Backend model - database, auth, API operations */
export const backendModel = createUseCaseModel('backend');

/** Search model - fast codebase exploration */
export const searchModel = createUseCaseModel('search');

/** Sandbox Init model - project classification */
export const sandboxInitModel = createUseCaseModel('sandboxInit');

/** prd model - generate prd */
export const prdModel = createUseCaseModel("prd")

// ============================================
// BACKWARD COMPATIBILITY (DEPRECATED)
// ============================================

/**
 * @deprecated Use use-case specific models instead (orchestratorModel, coderModel, etc.)
 * Retryable model with intelligent fallback:
 * Primary: Claude Sonnet 4.5
 * Fallback: Gemini 3 Pro
 */
export const retryableModel = model => createRetryable({
    model: model || models.gateway.sonnet45,
    retries: [
        models.gateway.sonnet45,
        models.gateway.v0,
        // models.openrouter.gemini3_pro_preview
    ],
    onError: (context) => {
        const { current, attempts } = context;
        console.error(
            `[AI-Retry] Attempt ${attempts.length} with ${current.model.provider}/${current.model.modelId} failed:`,
            current.type === 'error' ? current.error : 'Result-based retry'
        );
    },
    onRetry: (context) => {
        const { current, attempts } = context;
        console.log(
            `[AI-Retry] Retrying attempt ${attempts.length + 1} with model ${current.model.provider}/${current.model.modelId}...`
        );
    },
});

/**
 * @deprecated Use use-case specific models instead (orchestratorModel, coderModel, etc.)
 */
export const wrappedThinkingModel = model => wrapLanguageModel({
    model,
    middleware: [
        extractReasoningMiddleware({ tagName: 'thinking' }),
        devToolsMiddleware(),
    ]
})