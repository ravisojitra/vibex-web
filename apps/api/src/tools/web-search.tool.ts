import { tool } from 'ai';
import { z } from 'zod';

export const webSearchTool = tool({
    description: `Search the web for real-time information about any topic using Exa AI.
Use this tool when you need up-to-date information that might not be available 
in your training data, or when you need to verify current facts.

The search results will include relevant snippets and URLs from web pages.
This is particularly useful for questions about current events, technology updates,
or any topic that requires recent information.`,
    inputSchema: z.object({
        search_term: z.string().describe(`The search term to look up on the web. Be specific and include 
       relevant keywords for better results. For technical queries, 
       include version numbers or dates if relevant.`),
    }),
    execute: async ({ search_term }) => {
        // TODO: Implement web search
        return { success: true, results: [] };
    },
});

