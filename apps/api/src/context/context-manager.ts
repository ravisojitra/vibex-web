import { convertToModelMessages, type ModelMessage } from 'ai';
import type { FileUpload } from '@/sandbox';
import type { ChatMessage } from '@/features/chat/chat.types';
import type {
    ContextPrepareOptions,
    PlatformType,
} from './types';
import { ContextAnalyzer, type ContextAnalysis } from './context-analyzer';
import { MessagePruner } from './message-pruner';
import { CodeReranker } from './reranker';
import { convertChatToModelMessages, type DataPartType } from './convert-messages';

/**
 * ContextManager - Message processing for context preparation
 *
 * ## Responsibilities (Simplified)
 * 1. **Analysis** - Determines context needs (if not first gen)
 * 2. **Message Pruning** - Manus-style compression
 * 3. **File Reranking** - Select relevant files
 * 4. **Message Conversion** - Convert to ModelMessage[]
 *
 * ## What's NOT Here Anymore
 * - Runtime context injection (moved to ContextInjector)
 * - Context slots / slot markers (moved to ContextInjector)
 * - Skills injection (moved to ContextInjector)
 * - Memory loading (moved to chat.service.ts + ContextInjector)
 *
 * ## Flow
 * ```
 * chat.service.ts
 *     ↓
 * ContextManager.prepare() → Analysis, pruning, reranking, conversion
 *     ↓
 * ContextInjector.inject() → Runtime, platform, skills, files, memory
 *     ↓
 * Agent execution
 * ```
 */
export interface ContextManagerResult {
    /** Processed messages (pruned, reranked, converted) */
    messages: ModelMessage[];

    /** Analysis of what the request needs */
    analysis: ContextAnalysis | null;

    /** Reranked files to pass to ContextInjector */
    rerankedFiles: FileUpload[];
}

export class ContextManager {
    private analyzer: ContextAnalyzer;
    private pruner: MessagePruner;
    private reranker: CodeReranker;

    constructor() {
        this.analyzer = new ContextAnalyzer();
        this.pruner = new MessagePruner();
        this.reranker = new CodeReranker();
    }

    /**
     * Main entry point - processes messages for the agent
     *
     * NOTE: This no longer injects context. That's handled by ContextInjector.
     */
    async prepare(input: ContextPrepareOptions): Promise<ContextManagerResult> {
        const { messages: inputMessages, files, options } = input;
        const messages = [...inputMessages];

        const {
            isFirstGeneration,
            isToolApprovalFlow,
            rerankTokenLimit = 4096,
            enableReranking = true,
            maxTurns = 5,
        } = options;

        if (isToolApprovalFlow) {
            return {
                messages: await convertToModelMessages(messages),
                rerankedFiles: [],
                analysis: null,
            }
        }

        console.log('🎯 ContextManager.prepare()');
        console.log(`   Mode: ${isFirstGeneration ? 'First Gen' : isToolApprovalFlow ? 'HITL' : 'Normal'}`);
        console.time('context-manager-prepare');

        // ========================================
        // STEP 1: RUN ANALYSIS (if not first gen and not HITL)
        // ========================================
        let analysis: ContextAnalysis | null = null;
        if (!isFirstGeneration) {
            console.time('context-analysis');
            analysis = await this.analyzer.analyze({ messages });
            console.timeEnd('context-analysis');
            console.log(`📊 Analysis: type=${analysis.requestType}, history=${analysis.needsConversationHistory}`);
        }

        // ========================================
        // STEP 2: RERANK FILES (parallel-safe)
        // ========================================
        let rerankedFiles: FileUpload[] = files;
        if (enableReranking && files.length > 0) {
            rerankedFiles = await this.rerankFiles(messages, files, rerankTokenLimit);
            console.log(`📁 Files: ${files.length} → ${rerankedFiles.length} (reranked)`);
        }

        // ========================================
        // STEP 3: PREPARE MESSAGES
        // ========================================
        let processedMessages: ModelMessage[];

        // Get pruning options based on analysis
        const historyNeed = analysis?.needsConversationHistory ?? 'full';
        const pruneOptions = this.getPruneOptions(historyNeed, analysis?.needsDeepReasoning ?? false, maxTurns);

        // Construct excludeParts based on analysis dependencies
        const excludeParts: DataPartType[] = [];
        // If file is NOT a resource, exclude file transformation
        if (analysis?.isAttachedResourceReferenceOrResource !== 'resource') {
            excludeParts.push('data-file');
        }

        // Special case: 'none' history - only keep current user message
        if (historyNeed === 'none') {
            // Minimal context: only keep current user message
            processedMessages = await this.filterToCurrentRequest(messages, excludeParts);
            console.log(`⚡ Minimal context: ${messages.length} → ${processedMessages.length} messages`);
        } else {
            // Normal flow: prune then convert
            const prunedMessages = await this.pruner.pruneMessages({
                messages,
                maxTurns: pruneOptions.maxTurns,
                removeToolCalls: false,
                removeReasoning: pruneOptions.removeReasoning,
                ensureUserFirst: true,
                preserveFirstUserMessage: pruneOptions.preserveFirstUserMessage,
                enableContextCompression: true,
            });

            processedMessages = await convertChatToModelMessages(prunedMessages, { excludeParts });
            console.log(`✂️ Messages: ${messages.length} → ${processedMessages.length}`);
        }

        console.timeEnd('context-manager-prepare');
        console.log(`📤 Output: ${processedMessages.length} messages, ${rerankedFiles.length} files`);

        return {
            messages: processedMessages,
            analysis,
            rerankedFiles,
        };
    }

    // ========================================
    // HELPER METHODS
    // ========================================

    /**
     * Get pruning options based on analysis
     */
    private getPruneOptions(
        historyNeed: 'none' | 'minimal' | 'full',
        needsDeepReasoning: boolean,
        defaultMaxTurns: number
    ): {
        maxTurns: number;
        removeReasoning: boolean;
        preserveFirstUserMessage: boolean;
    } {
        switch (historyNeed) {
            case 'none':
                return {
                    maxTurns: 0,
                    removeReasoning: true,
                    preserveFirstUserMessage: false,
                };
            case 'minimal':
                return {
                    maxTurns: 3,
                    removeReasoning: !needsDeepReasoning,
                    preserveFirstUserMessage: false,
                };
            case 'full':
            default:
                return {
                    maxTurns: needsDeepReasoning ? defaultMaxTurns + 5 : defaultMaxTurns,
                    removeReasoning: !needsDeepReasoning,
                    preserveFirstUserMessage: true,
                };
        }
    }

    /**
     * Filter to only current user request
     */
    private async filterToCurrentRequest(
        messages: ChatMessage[],
        excludeParts: DataPartType[] = []
    ): Promise<ModelMessage[]> {
        const userMessages = messages.filter(m => m.role === 'user');
        const lastUserMessage = userMessages[userMessages.length - 1];

        if (!lastUserMessage) {
            console.warn('⚠️ No user message found');
            return [];
        }

        return await convertChatToModelMessages([lastUserMessage], { excludeParts });
    }

    /**
     * Rerank files by relevance
     */
    private async rerankFiles(
        messages: ChatMessage[],
        files: FileUpload[],
        tokenLimit: number
    ): Promise<FileUpload[]> {
        const query = this.reranker.extractQuery(messages);
        const result = await this.reranker.rerankFiles({
            query,
            files,
            tokenLimit,
            scoreThreshold: 0.7,
            maxFiles: 20,
        });
        return result.files;
    }
}
