import { tool } from 'ai';
import { z } from 'zod';
import type { AgentContext } from '@/features/chat/chat.types';

export const globSearchTool = tool({
    description: `Find all files matching a glob pattern in the project using native find command.
Useful for discovering files by naming patterns or extensions.`,
    inputSchema: z.object({
        glob_pattern: z.string().describe('Glob pattern to match files against\n         Examples: "*.json", "src/**/*.test.tsx", "**/README.md"'),
        base_path: z.string().default('.').describe('Base directory to search from (default is project root ".")'),
    }),

    execute: async ({ glob_pattern, base_path }, { experimental_context: context }) => {
        const { sandbox } = context as AgentContext;

        try {
            const files = await sandbox.searchFiles(glob_pattern, base_path);
            return { files: files || [] };
        }
        catch (error) {
            console.log('Failed to search files => ', glob_pattern, base_path, error);
            return { files: [], message: error instanceof Error ? error.message : "Failed to search files" };
        }
    },
});

