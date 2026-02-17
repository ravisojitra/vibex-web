/**
 * search_tools Meta-Tool
 *
 * Allows Claude to discover available MCP tools on-demand.
 * Uses BM25 search for relevance ranking.
 */

import { tool } from 'ai';
import { z } from 'zod';
import { createBM25Index, bm25Search, type SearchableItem } from '@/lib/bm25';
import type { ToolSet } from 'ai';

/**
 * Creates a search_tools tool that searches through pre-loaded MCP tools
 *
 * @param mcpTools - All MCP tools pre-loaded from integrations
 * @returns A tool that can search for relevant tools by query
 */
export function createSearchToolsTool(mcpTools: ToolSet) {
    // Build searchable index from pre-loaded MCP tools
    const toolIndex: SearchableItem[] = Object.entries(mcpTools).map(([name, toolDef]) => {
        // Extract description from tool definition
        const description: string = (toolDef as { description?: string })?.description || '';

        // Extract integration from tool name prefix (e.g., "linear_create_issue" -> "linear")
        const underscoreIndex = name.indexOf('_');
        const integration: string = underscoreIndex > 0 ? name.substring(0, underscoreIndex) : 'unknown';

        return {
            name,
            description,
            integration,
        };
    });

    // Pre-build BM25 index for fast search
    const bm25Index = createBM25Index(toolIndex);

    // Get unique integration names for helpful error messages
    const availableIntegrations = [...new Set(toolIndex.map((t) => t.integration))];

    return tool({
        description: `Search for available integration tools across connected services.

Use this tool when you need to interact with external services like:
- Project management: Linear, Jira, Asana
- Communication: Slack, Discord, Email
- Documentation: Notion, Confluence
- Code: GitHub, GitLab

Returns tool names and descriptions that you can call directly.
If no results found, continue with other tasks.

Examples:
- "create issue" → finds tools like linear_create_issue, github_create_issue
- "send message slack" → finds slack_send_message, slack_post_to_channel
- "notion database" → finds notion_query_database, notion_create_database

Connected integrations: ${availableIntegrations.join(', ') || 'none'}`,

        inputSchema: z.object({
            query: z.string().describe('Description of the capability you need (e.g., "create issue", "send message")'),
            integration: z.string().optional().describe('Filter by specific integration (e.g., "linear", "slack", "notion")')
        }),

        execute: async ({ query, integration }) => {
            // Handle case where no MCP tools are available
            if (toolIndex.length === 0) {
                return {
                    available_tools: [] as SearchableItem[],
                    message: 'No integration tools are available. No MCP integrations are connected.',
                    hint: 'Continue with your other tasks.',
                };
            }

            // Search using BM25
            const results = bm25Search(query, bm25Index, { integration, limit: 3 });

            if (results.length === 0) {
                return {
                    available_tools: [] as SearchableItem[],
                    message: `No tools found matching "${query}".`,
                    connected_integrations: availableIntegrations,
                    hint: 'Try a different query or continue with your next task.',
                };
            }

            return {
                available_tools: results,
                hint: 'These tools are now available. Call them by name to use them.',
            };
        },
    });
}

/**
 * Get the list of MCP tool names from a ToolSet
 * Useful for building the activeTools list
 */
export function getMcpToolNames(mcpTools: ToolSet): string[] {
    return Object.keys(mcpTools);
}
