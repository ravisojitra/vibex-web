import { tool } from 'ai';
import { z } from 'zod';
import type { AgentContext } from '@/features/chat/chat.types';

/**
 * Partially masks a value, showing approximately half of the characters.
 */
function partialMask(value: string): string {
    if (value.length <= 4) {
        return '****';
    }
    const visibleLength = Math.ceil(value.length / 2);
    const visible = value.substring(0, visibleLength);
    const masked = '*'.repeat(value.length - visibleLength);
    return visible + masked;
}

/**
 * Masks sensitive values in .env file content.
 * Only keys containing "_PUBLIC_" will have their full values shown.
 * Other keys will have their values partially masked.
 */
function maskEnvFileContent(content: string): string {
    return content
        .split('\n')
        .map(line => {
            const trimmed = line.trim();
            // Skip empty lines and comments
            if (!trimmed || trimmed.startsWith('#')) {
                return line;
            }

            const eqIndex = line.indexOf('=');
            if (eqIndex === -1) {
                return line;
            }

            const key = line.substring(0, eqIndex);
            const value = line.substring(eqIndex + 1);

            // Show full values for keys containing "_PUBLIC_"
            if (key.includes('_PUBLIC_')) {
                return line;
            }

            // Partially mask the value for non-public keys
            return `${key}=${partialMask(value)}`;
        })
        .join('\n');
}

/**
 * Checks if a file path is an environment file (.env, .env.local, .env.production, etc.)
 */
function isEnvFile(filePath: string): boolean {
    const fileName = filePath.split('/').pop() || '';
    return fileName === '.env' || fileName.startsWith('.env.');
}

export const readFileTool = tool({
    description: 'Read the contents of a file relative to the next.js project root directory.',
    inputSchema: z.object({
        file_path: z.string().describe('Path to the file to read relative to the next.js project root directory.'),
    }),
    execute: async ({ file_path }, { experimental_context: context }) => {
        const { sandbox } = context as AgentContext;

        try {
            let content = await sandbox.readFile(file_path);

            // Mask sensitive values in .env files
            if (isEnvFile(file_path) && content) {
                content = maskEnvFileContent(content);
            }

            return { success: true, content: content || "" };
        }
        catch (error) {
            console.log('Failed to read file => ', file_path);
            return { success: false, content: "", message: "Failed to read file or File not exists" };
        }
    },
});

