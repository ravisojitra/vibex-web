import { RelaceService } from '@/features/relace';
import { SandboxFactory } from '@/sandbox';
import type { Project } from './schema';

/**
 * Update or add multiple environment variables in .env file
 */
export async function updateEnvVariables(
    projectData: Project,
    sandbox: Awaited<ReturnType<typeof SandboxFactory.getInstance>>,
    variables: Record<string, string>
): Promise<void> {
    // Read existing .env.local
    let envContent = '';
    try {
        envContent = await sandbox.readFile('.env.local');
    } catch (error) {
        console.log('📄 .env.local file does not exist, creating new one');
    }

    const lines = envContent.split('\n');
    const newVars = { ...variables };

    // Update if exists
    const updatedLines = lines.map(line => {
        const trimmedLine = line.trim();
        if (!trimmedLine || trimmedLine.startsWith('#')) {
            return line;
        }
        const [key] = trimmedLine.split('=', 1);
        const trimmedKey = key?.trim();
        if (trimmedKey && newVars[trimmedKey]) {
            const value = newVars[trimmedKey];
            delete newVars[trimmedKey]; // remove from newVars as it's been handled
            return `${trimmedKey}="${value}"`;
        }
        return line;
    });

    // Add new variables that were not found
    for (const key in newVars) {
        if (Object.prototype.hasOwnProperty.call(newVars, key)) {
            updatedLines.push(`${key}="${newVars[key]}"`);
        }
    }

    const newEnvContent = updatedLines.join('\n');

    await Promise.all([
        sandbox.uploadFile('.env.local', newEnvContent),
        projectData.relaceRepoId && RelaceService.writeFiles(projectData.relaceRepoId, [
            { path: ".env.local", code: newEnvContent },
        ])
    ]);
}
