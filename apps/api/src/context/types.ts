import type { ChatMessage } from '@/features/chat/chat.types';
import type { Project } from '@/lib/schema';
import type { FileUpload } from '@/sandbox';
import type { ContextAnalysis } from './context-analyzer';

// ============================================
// INPUT OPTIONS
// ============================================

/**
 * Main input options for ContextManager.prepare()
 */
export interface ContextPrepareOptions {
    /** Chat messages to process */
    messages: ChatMessage[];

    /** Project data with PRD, type, etc. */
    project: Project;

    /** Files from sandbox/backup */
    files: FileUpload[];

    /** Request-specific options */
    options: RequestOptions;
}

/**
 * Request-specific options that change per request
 */
export interface RequestOptions {
    /** Whether this is the first code generation (no commits yet) */
    isFirstGeneration: boolean;

    /** Whether this is a HITL continuation (user responding to tool confirmation) */
    isToolApprovalFlow: boolean;

    /** Maximum conversation turns to keep */
    maxTurns?: number;

    /** Token limit for reranked files */
    rerankTokenLimit?: number;

    /** Enable file reranking */
    enableReranking?: boolean;
}

// ============================================
// PLATFORM TYPES
// ============================================

export type PlatformType = 'web' | 'mobile';

/**
 * Platform-specific context configuration
 */
export interface PlatformConfig {
    /** Platform identifier */
    platform: PlatformType;

    /** Normal instructions (always included) */
    instructions: string;

    /** First-time setup instructions (only on first generation) */
    setupInstructions?: string;

    /** Tools that are always available for this platform */
    baseTools: string[];

    /** Tools that are conditionally available */
    conditionalTools: {
        /** Tools available when database features are needed */
        database?: string[];
        /** Tools available when auth features are needed */
        auth?: string[];
        /** Tools available when payment features are needed */
        payments?: string[];
        /** Tools available during first generation */
        firstGeneration?: string[];
    };
}

// ============================================
// INTERNAL TYPES
// ============================================

/**
 * Intermediate context data built during preparation
 */
export interface BuiltContext {
    /** PRD content if applicable */
    prd: string | null;

    /** Platform instructions */
    platformInstructions: string;

    /** Setup instructions (first generation only) */
    setupInstructions: string | null;

    /** File context summary */
    filesContext: string | null;

    /** Integration instructions */
    integrationsContext: string | null;
}

/**
 * Options for message building/pruning
 */
export interface MessageBuildOptions {
    messages: ChatMessage[];
    maxTurns: number;
    isToolApprovalFlow: boolean;
    preserveFirstUserMessage: boolean;
}

/**
 * Options for AI SDK's pruneMessages function
 */
export interface AiSdkPruneOptions {
    reasoning?: 'all' | 'before-last-message' | 'none';
    toolCalls?: 'all' | 'before-last-message' | `before-last-${number}-messages` | 'none';
    emptyMessages?: 'keep' | 'remove';
}
