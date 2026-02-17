import { tool } from 'ai';
import { z } from 'zod';
import type { AgentContext } from '@/features/chat/chat.types';

const MAX_OUTPUT_SIZE = 2000; // 2KB limit to prevent content length issues

function truncateOutput(output: string): { text: string; truncated: boolean } {
    if (output.length <= MAX_OUTPUT_SIZE) {
        return { text: output, truncated: false };
    }
    const truncated = output.slice(0, MAX_OUTPUT_SIZE);
    return { text: truncated, truncated: true };
}

function sanitizeCommandName(command: string): string {
    // Extract the first word (command name) from the command string
    const firstWord = command.trim().split(/\s+/)[0] || 'command';

    // Remove all special characters except alphabets and hyphens
    let sanitized = firstWord.replace(/[^a-zA-Z-]/g, '');

    // Remove any leading non-alphabetic characters (including hyphens)
    sanitized = sanitized.replace(/^[^a-zA-Z]+/, '');

    // If empty after sanitization, use default
    if (!sanitized) {
        sanitized = 'command';
    }

    // Ensure it starts with an alphabet (already handled above, but double-check)
    if (!/^[a-zA-Z]/.test(sanitized)) {
        sanitized = 'command-' + sanitized;
    }

    return sanitized.toLowerCase();
}

export const bashTool = tool({
    description: `Execute a bash command inside the project directory. This command can be used for any terminal command that helps you achieve your goals. Few of the examples are: list directory contents (project files only), grep search with patterns, glob search with patterns, npm install <package_name>, etc.

IMPORTANT: Avoid commands that return extremely large outputs (e.g., recursive listing of node_modules like "find node_modules" or "ls -R node_modules"). These can return megabytes of text and cause issues. Instead, use targeted commands with depth limits (e.g., "ls node_modules" without -R, or "find . -maxdepth 2"). Output is automatically truncated to 2KB if it exceeds this limit.

This tool will run at the project root directory. Avoid navigating through ignored directories like "node_modules" or "dist" or any other directory that starts with dot.`,
    inputSchema: z.object({
        command: z.string().describe('The bash command to execute. Use this tool only for terminal commands. Avoid commands that return very large outputs. Project build commands are not allowed and supported.'),
    }),

    execute: async ({ command }, { experimental_context: context }) => {
        const { sandbox } = context as AgentContext;
        try {
            const commandName = sanitizeCommandName(command);
            const output = await sandbox.executeCommand(commandName, command);
            if (output?.exitCode !== 0) {
                console.log(output?.stderr)
                const { text, truncated } = truncateOutput(output?.stdout || "");
                return {
                    success: false,
                    stdout: text,
                    message: truncated ? "Failed to execute command (output truncated due to size)" : "Failed to execute command"
                };
            }
            const { text, truncated } = truncateOutput(output?.stdout || "");
            return {
                success: true,
                stdout: text,
                message: truncated ? "Command executed successfully (output truncated to 2KB due to size limit)" : "Command executed successfully"
            };
        }
        catch (error) {
            console.log('Failed to execute command => ', command, error);
            return { success: false, stdout: "", message: "Failed to execute command" };
        }
    },
});

