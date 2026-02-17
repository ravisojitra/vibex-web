import type { AgentContext } from '@/features/chat/chat.types';
import { tool } from 'ai';
import { z } from 'zod';

export const deleteFileTool = tool({
    description: `Delete a file from the next.js project.

Args:
  file_path: Path of the file to delete relative to the next.js project root directory.`,
    inputSchema: z.object({
        file_path: z.string().describe('Relative path (from the project root) where the file should be deleted.'),
    }),
    execute: async ({ file_path }, { experimental_context: context }) => {
        const { sandbox, fileChangesTracker } = context as AgentContext;

        try {
            await sandbox.deleteFile(file_path);
            fileChangesTracker.set(file_path, { code: '', action: 'delete' });
            console.log('Deleted file => ', file_path);
            return { success: true, message: "File deleted successfully" };
        } catch (error) {
            console.log('Failed to delete file => ', file_path, error);
            return { success: false, message: error instanceof Error ? error.message : "Failed to delete file" };
        }
    },

});

