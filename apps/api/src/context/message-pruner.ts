import type { ChatMessage } from '@/features/chat/chat.types';
import { ContextTransformer, type TransformerConfig } from './context-transformer';

export interface PruneOptions {
    messages: ChatMessage[];
    maxTurns: number;
    removeToolCalls: boolean;
    removeReasoning: boolean;
    ensureUserFirst: boolean;
    preserveFirstUserMessage?: boolean; // Always keep the first user message (app idea)
    /** Enable 12-factor agents context compression */
    enableContextCompression?: boolean;
    /** Custom transformer config */
    transformerConfig?: Partial<TransformerConfig>;
}

/**
 * Handles intelligent message history pruning using AI SDK's built-in pruneMessages
 * with optional 12-factor agents context compression
 * 
 * @see https://ai-sdk.dev/docs/reference/ai-sdk-ui/prune-messages
 * @see https://github.com/humanlayer/12-factor-agents/blob/main/content/factor-03-own-your-context-window.md
 * 
 * Benefits:
 * - Production-tested AI SDK pruning
 * - Handles reasoning/thinking content properly
 * - Smart tool call pruning with fine-grained control
 * - 12-factor agents: token-efficient XML compression (optional)
 * - 12-factor agents: removes low-value tool history
 */
export class MessagePruner {
    private transformer: ContextTransformer;

    constructor(transformerConfig?: Partial<TransformerConfig>) {
        this.transformer = new ContextTransformer(transformerConfig);
    }

    /**
     * Prunes messages with optional 12-factor agents compression
     * Returns ChatMessage[] - caller handles conversion to ModelMessage[]
     */
    async pruneMessages(options: PruneOptions): Promise<ChatMessage[]> {
        const {
            messages,
            maxTurns,
            // Note: removeToolCalls and removeReasoning are kept in interface for API compatibility
            // but not used here - caller can apply these via convertChatToModelMessages if needed
            ensureUserFirst,
            preserveFirstUserMessage = true, // Default: always preserve first user message
            enableContextCompression = true, // Default: enable 12-factor agents compression
        } = options;

        // Step 0: Extract the very first user message (app idea) if we need to preserve it
        let firstUserMessage: ChatMessage | null = null;
        if (preserveFirstUserMessage) {
            firstUserMessage = messages.find(m => m.role === 'user') || null;
            if (firstUserMessage) {
                console.log('💡 Preserving first user message (app idea)');
            }
        }

        // Step 1: Limit to max turns first (before converting)
        let limitedMessages = this.limitToMaxTurns(messages, maxTurns);

        // Step 2: Ensure first message is from user
        if (ensureUserFirst) {
            limitedMessages = this.ensureUserFirst(limitedMessages);
        }

        // Step 3: If we have a first user message to preserve and it's not in limited messages, add it
        if (firstUserMessage && !limitedMessages.some(m => m.id === firstUserMessage!.id)) {
            // Insert at the beginning
            limitedMessages = [firstUserMessage, ...limitedMessages];
            console.log('📌 Re-inserted first user message at the beginning');
        }

        // Step 4: Apply 12-factor agents context compression (if enabled)
        if (enableContextCompression) {
            console.log('🔄 Applying 12-factor agents context compression...');
            const transformed = this.transformer.transform(limitedMessages);
            const stats = this.transformer.getStats(limitedMessages, transformed);
            console.log(`📊 Compression stats: ${stats.originalCount} → ${stats.transformedCount} messages (${stats.reduction}% reduction), ${stats.toolsExcluded} tools excluded`);

            // Return transformed ChatMessage[] - caller will convert to ModelMessage[]
            return transformed;
        }

        // No compression: return limited messages directly
        // Caller will convert to ModelMessage[] using convertChatToModelMessages
        return limitedMessages;
    }

    /**
     * Limits messages to recent N turns (inspired by Dyad)
     * Each turn = user + assistant pair
     */
    private limitToMaxTurns(messages: ChatMessage[], maxTurns: number): ChatMessage[] {
        const maxMessages = maxTurns * 2; // Each turn is 2 messages

        if (messages.length <= maxMessages) {
            return messages;
        }

        // Take only recent messages
        return messages.slice(-maxMessages);
    }

    /**
     * Ensures the first message is from user (Dyad pattern)
     * This prevents orphaned assistant responses
     */
    private ensureUserFirst(messages: ChatMessage[]): ChatMessage[] {
        if (messages.length === 0) return messages;

        // If first message is not from user, find the first user message
        if (messages?.[0]?.role !== 'user') {
            const firstUserIndex = messages.findIndex(m => m.role === 'user');

            if (firstUserIndex > 0) {
                return messages.slice(firstUserIndex);
            } else if (firstUserIndex === -1) {
                // No user messages found - return empty to avoid errors
                console.warn('No user messages found in history');
                return [];
            }
        }

        return messages;
    }
}