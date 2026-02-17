/**
 * Runtime Context Builder
 *
 * Builds runtime state context message for the agent.
 * This provides information about the current application state
 * including preview URL, env variables, and dev server status.
 */

import type { Sandbox } from '@/sandbox';
import { DEFAULT_PORTS } from '@/sandbox';

// Slot marker for runtime context
export const RUNTIME_CONTEXT_MARKER = '<!-- SLOT:runtime-context -->';

export interface RuntimeContextOptions {
    sandbox: Sandbox;
    projectType: 'web' | 'mobile';
}

export interface RuntimeContextResult {
    content: string;
    previewUrl: string;
    port: number;
    envKeys: { key: string; maskedValue: string }[];
    devCommand: string;
}

/**
 * Mask an environment variable value for security.
 * Shows first 3 characters, masks the rest with asterisks.
 *
 * @example
 * maskEnvValue("sk_live_abc123xyz") => "sk_***********"
 * maskEnvValue("ab") => "ab"
 */
export function maskEnvValue(value: string): string {
    if (value.length <= 3) return value;
    return value.substring(0, 3) + '*'.repeat(value.length - 3);
}

/**
 * Parse env content and return keys with masked values
 */
export function parseEnvWithMaskedValues(
    envContent: string
): { key: string; maskedValue: string }[] {
    const lines = envContent.split('\n');
    const result: { key: string; maskedValue: string }[] = [];

    for (const line of lines) {
        const trimmedLine = line.trim();

        // Skip empty lines and comments
        if (!trimmedLine || trimmedLine.startsWith('#')) {
            continue;
        }

        // Parse KEY=VALUE format
        const eqIndex = trimmedLine.indexOf('=');
        if (eqIndex === -1) continue;

        const key = trimmedLine.substring(0, eqIndex).trim();
        let value = trimmedLine.substring(eqIndex + 1).trim();

        // Remove surrounding quotes if present
        if (
            (value.startsWith('"') && value.endsWith('"')) ||
            (value.startsWith("'") && value.endsWith("'"))
        ) {
            value = value.slice(1, -1);
        }

        if (key && value) {
            result.push({
                key,
                maskedValue: maskEnvValue(value),
            });
        }
    }

    return result;
}

/**
 * Build runtime context for the agent.
 * This provides information about the current application state.
 */
export async function buildRuntimeContext(
    options: RuntimeContextOptions
): Promise<RuntimeContextResult> {
    const { sandbox, projectType } = options;
    const port = DEFAULT_PORTS[projectType];

    // Get preview URL (async)
    const previewUrl = await sandbox.getPreviewUrl(port);

    // Read .env.local and parse with masked values
    let envKeys: { key: string; maskedValue: string }[] = [];
    try {
        const envContent = await sandbox.readFile('.env.local');
        envKeys = parseEnvWithMaskedValues(envContent);
    } catch {
        // .env.local doesn't exist - that's okay
        console.log('Runtime context: No .env.local found');
    }

    // Determine dev command based on project type
    const devCommand =
        projectType === 'mobile' ? 'npx expo start --tunnel' : 'npm run dev';

    // Build content string
    const content = buildRuntimeContextContent({
        previewUrl,
        port,
        envKeys,
        devCommand,
        projectType,
    });

    return {
        content,
        previewUrl,
        port,
        envKeys,
        devCommand,
    };
}

interface RuntimeContentOptions {
    previewUrl: string;
    port: number;
    envKeys: { key: string; maskedValue: string }[];
    devCommand: string;
    projectType: 'web' | 'mobile';
}

function buildRuntimeContextContent(options: RuntimeContentOptions): string {
    const { previewUrl, port, envKeys, devCommand, projectType } = options;

    const sections: string[] = [];

    sections.push(RUNTIME_CONTEXT_MARKER);
    sections.push('# Application Runtime State');
    sections.push('');

    // Preview URL section
    sections.push('## Preview');
    sections.push(`- **URL:** ${previewUrl}`);
    sections.push(`- **Port:** ${port}`);
    sections.push('');

    // Dev server section
    sections.push('## Development Server');
    sections.push(`- **Status:** Running`);
    sections.push(`- **Project is already running with command:** \`${devCommand}\``);
    sections.push(`- **Platform:** ${projectType}`);
    sections.push('');

    // Environment variables section
    sections.push('## Configured Environment Variables');
    if (envKeys.length > 0) {
        sections.push(
            'The following environment variables are configured in `.env.local`:'
        );
        sections.push('');
        for (const { key, maskedValue } of envKeys) {
            sections.push(`- \`${key}\`: \`${maskedValue}\``);
        }
    } else {
        sections.push('No environment variables configured in `.env.local`.');
    }
    sections.push('');

    // File sync info
    sections.push('## File Synchronization');
    sections.push('- File changes are synced to the sandbox in realtime');
    sections.push(
        '- Changes you make will be immediately reflected in the preview'
    );
    sections.push('');

    return sections.join('\n');
}
