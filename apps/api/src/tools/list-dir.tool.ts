import { tool } from 'ai';
import { z } from 'zod';
import type { AgentContext } from '@/features/chat/chat.types';

export const listDirTool = tool({
    description: `List the contents of a directory. The quick tool to use for discovery, before using more targeted
tools like semantic search or file reading. Useful to try to understand the file structure
before diving deeper into specific files. Can be used to explore the codebase.`,
    inputSchema: z.object({
        relative_workspace_path: z.string().describe('Path to list contents of, relative to the workspace root.'),
        recursive: z.boolean().describe('Whether to list contents of subdirectories recursively.'),
    }),

    execute: async ({ relative_workspace_path, recursive }, { experimental_context: context }) => {
        const { sandbox } = context as AgentContext;

        try {
            const contents = await sandbox.listFiles(relative_workspace_path, recursive ?? false);
            return { contents: contents || [] };
        }
        catch (error) {
            console.log('Failed to list directory => ', relative_workspace_path, error);
            return { contents: [], message: "Failed to list directory or directory not exists" };
        }
    },
});

