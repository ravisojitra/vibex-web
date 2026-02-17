import { tool } from 'ai';
import { z } from 'zod';
import type { AgentContext } from '@/features/chat/chat.types';

export const grepSearchTool = tool({
    description: 'Search for exact text matches across files in the project using native grep.',
    inputSchema: z.object({
        search_term: z.string().describe('Exact text string to search for'),
        file_glob: z.string().default('**/*.ts*').describe('Glob pattern to filter files (default **/*.ts* for TypeScript files)\n      Examples: "**/*.css" for CSS files, "src/components/**/*.tsx" for component files'),
        case_insensitive: z.boolean().default(false).describe('Whether to perform case-insensitive search (default False)'),
    }),

    execute: async ({ search_term, file_glob, case_insensitive }, { experimental_context: context }) => {
        const { sandbox } = context as AgentContext;

        try {
            const result = await sandbox.grepSearch(search_term, file_glob, case_insensitive);

            return { message: result?.stdout || "" };
        }
        catch (error) {
            console.log('Failed to search files => ', search_term, file_glob, error);
            return { message: error instanceof Error ? error.message : "Failed to search files" };
        }
    },
});

