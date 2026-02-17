// ============================================
// CONTEXT MANAGEMENT - SIMPLIFIED API
// ============================================

// Main entry points
export { ContextManager, type ContextManagerResult } from './context-manager';
export {
    ContextInjector,
    type ContextInjectorOptions,
    type ContextInjectorResult,
    type PlatformType,
    type ProjectContextInfo,
} from './context-injector';

// Message Conversion (Centralized conversion with data-* part handling)
export {
    convertChatToModelMessages,
    type DataPartType,
    type ConversionOptions,
} from './convert-messages';

// Types
export type {
    ContextPrepareOptions,
    RequestOptions,
} from './types';

// ============================================
// CORE UTILITIES (Used internally, also exported)
// ============================================

// Context Analyzer (AI-based request analysis)
export { ContextAnalyzer, type ContextAnalysis } from './context-analyzer';

// Message Pruner (Manus-style compression)
export { MessagePruner, type PruneOptions } from './message-pruner';

// Code Reranker (File relevance ranking)
export { CodeReranker, type RerankerOptions, type RerankerResult } from './reranker';

// Context Transformer (Tool result compression)
export {
    ContextTransformer,
    DEFAULT_TRANSFORMER_CONFIG,
    type TransformerConfig
} from './context-transformer';

// Runtime Context (Application state information)
export {
    buildRuntimeContext,
    maskEnvValue,
    parseEnvWithMaskedValues,
    RUNTIME_CONTEXT_MARKER,
    type RuntimeContextOptions,
    type RuntimeContextResult,
} from './runtime-context';
