/**
 * Use Search Agent Tool
 *
 * Spawns a specialized search agent for fast, parallel codebase exploration.
 * The search agent runs with a clean context (no conversation history) and
 * returns compressed findings to the main agent.
 */

import { tool, type TextPart } from 'ai';
import { z } from 'zod';
import type { AgentContext } from '@/features/chat/chat.types';
import { createSearchAgent } from '@/agents/search';
import * as fs from "fs"
export const useSearchAgentTool = tool({
    description: `Explore the codebase using a specialized parallel search agent.

**WHEN TO USE:**
- Complex queries: "How does X work?", "Where is Y implemented?"
- Multi-file understanding across the codebase
- Exploring unfamiliar parts of the project
- Tracing dependencies and imports
- Understanding patterns and architecture

**WHEN NOT TO USE:**
- Reading a specific known file (use read_file directly)
- Files the user already mentioned
- Simple single-file operations

The search agent executes 4-12 tools in parallel per turn for speed,
then returns compressed findings with relevant files and key insights.`,

    inputSchema: z.object({
        query: z.string().describe('What to search for in the codebase. Be specific about what you want to understand.'),
        context: z.string().optional().describe('Additional context from the conversation that might help the search.'),
    }),

    execute: async ({ query, context }, { experimental_context }) => {
        try {
            console.log('[UseSearchAgent] Starting search for:', query);
            const agentContext = experimental_context as AgentContext;

            const searchAgent = createSearchAgent(agentContext);

            // Build search prompt with optional context
            const searchPrompt = context
                ? `${query}\n\nAdditional context: ${context}`
                : query;

            // Execute search agent (no UI streaming - internal operation)
            const stream = await searchAgent.stream([{ role: 'user', content: searchPrompt }]);

            // Accumulate all chunks into final PRD string
            for await (const chunk of stream.toUIMessageStream()) {
                if (chunk) {
                    agentContext.writer.write({
                        type: "data-search-agent-progress",
                        data: {
                            delta: chunk
                        },
                        transient: true
                    });
                }
            }

            await stream.consumeStream();

            const content = await stream.content;

            // Extract request_fulfilled result - use 'any' to access result property
            const requestFulfilledResult = content.find(
                c => c.type === 'tool-result' && (c as any).toolName === 'request_fulfilled'
            ) as any;

            if (requestFulfilledResult?.output.summary) {
                console.log('[UseSearchAgent] Search completed successfully');
                return requestFulfilledResult.output.summary;
            }

            // Fallback: extract last text content if request_fulfilled wasn't called
            const lastText = content.findLast(c => c.type === 'text') as TextPart | undefined;
            console.log('[UseSearchAgent] Search completed without request_fulfilled');
            return {
                success: false,
                summary: lastText?.text || 'Search completed but no structured result was returned.',
            };
        } catch (error) {
            console.error('[UseSearchAgent] Search failed:', error);
            return {
                success: false,
                summary: `Search failed: ${(error as Error).message}`,
            };
        }
    },
});
