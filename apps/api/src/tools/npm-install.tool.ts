import { tool } from 'ai';
import { z } from 'zod';
import type { AgentContext } from '@/features/chat/chat.types';

export const npmInstallTool = tool({
    description: 'Execute npm install commands inside the project directory. Commands are already being run from within the project folder.',
    inputSchema: z.object({
        command: z.string().describe('The npm install command to execute (e.g. "npm install <package_name>")'),
    }),

    execute: async ({ command }, { experimental_context: context }) => {
        const { sandbox, fileChangesTracker } = context as AgentContext;

        try {
            const result = await sandbox.npmInstall(command, false);

            const content = await sandbox.readFile('package.json');
            fileChangesTracker.set('package.json', { code: content, action: 'update' });

            return { success: true, message: result?.stdout || "" };
        }
        catch (error) {
            console.log('Failed to execute npm install command => ', command, error);
            return { success: false, message: error instanceof Error ? error.message : "Failed to execute npm install command" };
        }
    },
});

