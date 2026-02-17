/**
 * Type definitions for the prompt system
 */

export interface PlatformContext {
    /**
     * Platform identifier
     */
    platform: 'web' | 'mobile';

    /**
     * The formatted context string to be injected as a user message
     */
    content: string;

    /**
     * First-time setup instructions (only included when isFirstGeneration is true)
     */
    setupContext?: string;
}

export interface RequestContext {
    /**
     * Product Requirements Document
     */
    prd?: string | null;

    /**
     * Design system reference
     */
    designSystem?: string | null;

    /**
     * Available files in the codebase
     */
    files?: string | null;

    /**
     * Additional context specific to this request
     */
    additionalContext?: Record<string, any>;
}

export interface PromptBuilderOptions {
    /**
     * Platform type
     */
    platform: 'web' | 'mobile';

    /**
     * Request-specific context
     */
    requestContext?: RequestContext;

    /**
     * Any custom context to include
     */
    customContext?: string;
}

export interface BuiltPrompt {
    /**
     * The base system prompt (static)
     */
    systemPrompt: string;

    /**
     * Platform context to inject as user message
     */
    platformContext: string;

    /**
     * Request context to inject as user message (if any)
     */
    requestContext?: string;
}

