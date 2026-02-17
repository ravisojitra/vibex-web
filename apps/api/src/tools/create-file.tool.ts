import { tool } from 'ai';
import { z } from 'zod';
import type { AgentContext } from '@/features/chat/chat.types';
import { sanitizeCode } from '@/lib/utils';

export const createFile = tool({
    description: `Create a new source file by directly writing provided code.

This tool does not generate code. It writes the supplied code to the given file_path under the project's directory, then validates the project for runtime/type errors. File path must be relative to the next.js project's root directory.`,
    inputSchema: z.object({
        file_path: z.string().describe('Relative path (from the project root) where the file should be created.'),
        code: z.string().describe('The complete source code to write to the new file.'),
    }),

    execute: async ({ file_path, code }, { experimental_context: context }) => {
        const { sandbox, fileChangesTracker } = context as AgentContext;

        try {
            await sandbox.uploadFile(file_path, sanitizeCode(code));

            fileChangesTracker.set(file_path, { code, action: 'create' });
            console.log('Created file => ', file_path);
            return { success: true, message: "File created successfully" };
        } catch (error) {
            console.log('Failed to create file => ', file_path, error);
            return { success: false, message: error instanceof Error ? error.message : "Failed to create file" };
        }
    },
});

