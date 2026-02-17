import { generateObject } from 'ai';
import { z } from 'zod';
import { models } from '@/lib/models';
import type { ChatMessage } from '@/features/chat/chat.types';
import { REQUEST_CLASSIFICATION_PROMPT } from '@/prompts/request-classification';

/**
 * Context Analysis Schema
 *
 * This schema defines what the AI analyzer returns to help optimize context preparation.
 * Each field influences a different part of the context pipeline:
 *
 * - refined_query → Clarified, unambiguous version of user's request (generated FIRST)
 * - requestType → Tool selection
 * - needsDatabase → Tool selection (database tools)
 * - needsAuth → Tool selection (auth tools)
 * - needsConversationHistory → Summarization & message pruning
 * - needsIntegration → Context slots (integration instructions)
 * - needsDeepReasoning → Message pruning (preserve/remove reasoning)
 */
const contextAnalysisSchema = z.object({
    /**
     * Refined version of the user's query
     *
     * This is generated FIRST to provide clarity for all other analysis.
     * Handles cases where the user's query is:
     * - Too short or incomplete (e.g., "yes", "do it", "that one")
     * - An extension of previous context (e.g., "now add loading", "also the button")
     * - An affirmation or continuation (e.g., "sounds good, proceed", "yes, like that")
     * - Ambiguous combination of requests (e.g., "fix the thing and make it better")
     *
     * The refined query should:
     * - Be self-contained and unambiguous
     * - Include necessary context from conversation history
     * - Be specific enough that someone with no prior context can understand the task
     * - Preserve the user's intent while adding clarity
     */
    refined_query: z.string()
        .describe(`A refined, unambiguous version of the user's request.
            - If query is short/incomplete (e.g., "yes", "do it"), expand it with context from conversation
            - If query extends previous messages (e.g., "now add X"), include what it's adding to
            - If query is an affirmation (e.g., "sounds good"), clarify what is being affirmed
            - If query combines multiple things ambiguously, clarify each part
            - Make it self-contained so someone without conversation history understands the full task
            - Keep it concise but complete - typically 1-3 sentences`),

    requestType: z.enum([
        'new_feature',
        'bug_fix',
        'ui_change',
        'database_change',
        'refactor',
        'configuration',
        'design_system',
        'authentication',
        'other'
    ]).describe('Type of request being made'),

    needsDatabase: z.boolean()
        .describe('Whether this request requires database operations'),

    needsAuth: z.boolean()
        .describe('Whether this request involves authentication'),

    /**
     * How much conversation history is needed for this request?
     * 
     * - 'none': Standalone request (e.g., "fix button color", "add footer")
     *           Only current message needed, skip all history
     * - 'minimal': Recent context helpful (e.g., "now add the loading state")
     *              Keep last 2-3 turns, no summarization
     * - 'full': Complex continuation (e.g., "continue the auth system we discussed")
     *           Need full history with summarization
     */
    needsConversationHistory: z.enum(['none', 'minimal', 'full'])
        .describe(`How much conversation history is needed?
            - 'none': Standalone request like "fix button color", "add a footer" - only current message needed
            - 'minimal': Recent context helpful like "now add the loading state" - last 2-3 turns
            - 'full': Complex continuation like "continue the auth system" - need full history/summary`),

    /**
     * List of integration IDs the request needs
     * 
     * Examples:
     * - "add payment system" → ["stripe"]
     * - "send email notifications" → ["resend"]
     * - "add user authentication" → ["supabase-auth"]
     * - "store user files" → ["supabase-storage"]
     */
    needsIntegration: z.array(z.string())
        .describe(`Integration IDs needed for this request. Common IDs:
            - 'stripe' for payments
            - 'resend' for emails
            - 'ai-sdk' for ai related apps
            Return empty array [] if no integrations needed.`),

    /**
     * Should we preserve AI reasoning/thinking in context?
     * 
     * - true: Complex debugging, architectural decisions, multi-step problem solving
     * - false: Simple implementation, straightforward changes
     */
    needsDeepReasoning: z.boolean()
        .describe(`Should AI reasoning be preserved in context?
            - true: Complex debugging, architectural decisions, multi-step problems
            - false: Simple implementation, straightforward changes`),

    /**
     * How should attached files (especially images) be treated?
     *
     * - 'resource': File will be USED in the project (e.g., "apply image as background", "use this as logo")
     * - 'reference': File is visual guidance only (e.g., "make it look like this", "implement this design")
     * - 'none': No file attached or file is not relevant to the request
     *
     * KEY: Look for ACTION words (apply, use, add, set, display) → resource
     *      Look for COMPARISON words (like, match, implement, follow) → reference
     */
    isAttachedResourceReferenceOrResource: z.enum(['reference', 'resource', 'none'])
        .describe(`How to treat attached files:
            - 'resource': File will be USED/DISPLAYED in project (user says "apply as background", "use as logo", "add this image")
            - 'reference': File is visual guidance to generate code (user says "make it look like this", "implement this design")
            - 'none': No file attached or file not relevant to request`),
});

export type ContextAnalysis = z.infer<typeof contextAnalysisSchema>;

/**
 * Analyzes requests using AI to determine what context is needed
 */
export class ContextAnalyzer {
    /**
     * Analyzes the current request to determine context requirements
     */
    async analyze(options: {
        messages: ChatMessage[];
    }): Promise<ContextAnalysis> {
        const { messages } = options;

        // Build conversation context
        const conversationContext = this.buildConversationContext(messages);

        const analysisPrompt = REQUEST_CLASSIFICATION_PROMPT.replace('{{conversationContext}}', conversationContext);

        try {
            console.time("context-analysis");
            const result = await generateObject({
                model: models.gateway.sonnet45, // Fast & cheap for analysis
                schema: contextAnalysisSchema,
                messages: [
                    {
                        role: 'system',
                        content: 'You are an expert at analyzing coding requests and determining required context. Be conservative - only request context that is truly needed for this specific request. You always write output in JSON format.'
                    },
                    {
                        role: 'user',
                        content: `${analysisPrompt}\n\n<system>You must return the analysis in JSON format. Do not include any other text or comments. Your response must always start with { and end with } without adding \`\`\`json\`\`\`.</system>`
                    },

                ],
                temperature: 0.2, // Low temperature for consistent analysis
                experimental_repairText: async (text) => {
                    console.log("repairText->", text);
                    return text.text.replace('```json', '').replace('```', '');
                }
            });
            console.timeEnd("context-analysis");
            console.log("context-analysis result => ", result.object);
            return result.object;

        } catch (error) {
            console.error('Context analysis failed, using conservative defaults:', error);
            return this.getFallbackAnalysis(messages);
        }
    }

    /**
     * Builds conversation context from recent messages
     */
    private buildConversationContext(messages: ChatMessage[]): string {
        const recentMessages = [messages[0], ...messages.slice(-6)]; // Last 3 turns

        return recentMessages.filter(msg => msg !== undefined).map(msg => {
            const role = msg.role === 'user' ? 'USER' :
                msg.role === 'assistant' ? 'ASSISTANT' : 'SYSTEM';

            let content = '';
            if (msg.parts) {
                content = msg.parts
                    .filter((part: any) => part.type === 'text')
                    .map((part: any) => part.text)
                    .join('\n')
                    .substring(0, 1000); // Limit to prevent token explosion
            }

            return `${role}: ${content}`;
        }).join('\n\n');
    }

    /**
     * Fallback analysis if AI fails
     * Uses conservative defaults that won't break anything
     */
    private getFallbackAnalysis(messages?: ChatMessage[]): ContextAnalysis {
        // Extract the last user message as a basic fallback for refined_query
        const lastUserMessage = messages?.filter(m => m.role === 'user').pop();
        let fallbackQuery = 'Unable to analyze request';
        if (lastUserMessage?.parts) {
            const textPart = lastUserMessage.parts.find((p: any) => p.type === 'text');
            if (textPart && 'text' in textPart) {
                fallbackQuery = textPart.text.substring(0, 500);
            }
        }

        return {
            refined_query: fallbackQuery,
            requestType: 'other',
            needsDatabase: false,
            needsAuth: false,
            needsConversationHistory: 'full', // Conservative: keep context when unsure
            needsIntegration: [],
            needsDeepReasoning: false,
            isAttachedResourceReferenceOrResource: 'none',
        };
    }
}