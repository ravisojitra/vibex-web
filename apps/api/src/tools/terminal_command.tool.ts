import { tool } from 'ai';
import { z } from 'zod';
import type { AgentContext } from '@/features/chat/chat.types';

export const executeTerminalCommandTool = tool({
    description: 'Execute terminal commands inside the project directory. Commands are already being run from within the project folder.',
    inputSchema: z.object({
        command: z.string().describe('The terminal command to execute (e.g. "npm install <package_name> --dev"), (e.g. "npx drizzle-kit generate"), (e.g. "npx drizzle-kit migrate dev")'),
    }),
    execute: async ({ command }, { experimental_context: context }) => {
        const { sandbox } = context as AgentContext;

        try {
            const response = await sandbox.workspace?.process?.executeCommand?.(`cd ${sandbox.rootDir} && ${command}`);
            const exitCode = response?.exitCode ?? 0;
            return {
                success: exitCode === 0,
                stdout: response?.result,
                exitCode: exitCode,
            };
        }
        catch (error) {
            console.log('Failed to execute terminal command => ', command, error);
            return { success: false, stdout: "", exitCode: 1, message: error instanceof Error ? error.message : "Failed to execute terminal command" };
        }
    },
});

