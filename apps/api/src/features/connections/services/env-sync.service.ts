import { db } from "@/lib/db";
import { projects } from "@/lib/schema";
import { eq } from "drizzle-orm";
import { getOrRecreateSandbox } from "@/sandbox";
import { updateEnvVariables } from "@/lib/agent-utils";
import { ConnectionService } from "./connection.service";
import { IntegrationService } from "./integration.service";
import { INTEGRATION_REGISTRY } from "@vibex/constants";
import { RelaceService } from "@/features/relace";

export class EnvSyncService {
    /**
     * Sync all bound connections to a project's .env.local file
     * This is called after:
     * - Creating a new connection
     * - Updating connection credentials
     * - Binding/unbinding connections
     */
    static async syncProjectEnv(projectId: string, userId: string) {
        // Get project
        const [project] = await db
            .select()
            .from(projects)
            .where(eq(projects.id, projectId));

        if (!project || !project.sandboxId) {
            console.log(`Project ${projectId} has no sandbox, skipping env sync`);
            return { synced: false, reason: "no_sandbox" };
        }

        // Get all decrypted connections for this project
        const connections = await ConnectionService.getDecryptedProjectConnections(
            userId,
            projectId
        );

        // Collect all env variables from connections
        const envVariables: Record<string, string> = {};

        for (const connection of connections) {
            // Add all credentials from this connection (API key integrations)
            Object.assign(envVariables, connection.credentials);
        }

        // Sync OAuth integration tokens (using envSync mapping from registry)
        const oauthIntegrations = await IntegrationService.getDecryptedProjectIntegrations(
            userId,
            projectId
        );

        for (const integration of oauthIntegrations) {
            const definition = INTEGRATION_REGISTRY.find(i => i.id === integration.integrationId);
            if (definition?.envSync) {
                for (const [envKey, sourceField] of Object.entries(definition.envSync)) {
                    const value = (integration as unknown as Record<string, unknown>)[sourceField];
                    if (typeof value === 'string') {
                        envVariables[envKey] = value;
                    }
                }
            }
        }

        if (Object.keys(envVariables).length === 0) {
            console.log(`No env variables to sync for project ${projectId}`);
            return { synced: true, count: 0 };
        }

        try {
            // Get or recreate sandbox
            const sandbox = await getOrRecreateSandbox(project);

            // Update .env.local file
            await updateEnvVariables(project, sandbox, envVariables);

            console.log(
                `Synced ${Object.keys(envVariables).length} env variables to project ${projectId}`
            );

            return { synced: true, count: Object.keys(envVariables).length };
        } catch (error) {
            console.error(`Failed to sync env for project ${projectId}:`, error);
            return { synced: false, reason: "sync_error", error };
        }
    }

    /**
     * Sync a specific connection's credentials to all its bound projects
     * Called when connection credentials are updated
     */
    static async syncConnectionToProjects(connectionId: string, userId: string) {
        const connection = await ConnectionService.getConnection(connectionId, userId);

        if (!connection) {
            return { synced: false, reason: "connection_not_found" };
        }

        const results = [];
        for (const projectId of connection.projectIds) {
            const result = await this.syncProjectEnv(projectId, userId);
            results.push({ projectId, ...result });
        }

        return { synced: true, results };
    }

    /**
     * Remove specific environment variables from a project's .env.local file
     * Called when a connection is unbound from a project
     */
    static async removeEnvVariables(
        projectId: string,
        envKeys: string[]
    ): Promise<{ removed: boolean; count: number }> {
        // Get project
        const [project] = await db
            .select()
            .from(projects)
            .where(eq(projects.id, projectId));

        if (!project || !project.sandboxId) {
            console.log(`Project ${projectId} has no sandbox, skipping env removal`);
            return { removed: false, count: 0 };
        }

        try {
            const sandbox = await getOrRecreateSandbox(project);

            // Read existing .env.local
            let envContent = "";
            try {
                envContent = await sandbox.readFile(".env.local");
            } catch {
                // File doesn't exist, nothing to remove
                return { removed: true, count: 0 };
            }

            // Filter out the keys to remove
            const lines = envContent.split("\n");
            const keysToRemove = new Set(envKeys);
            let removedCount = 0;

            const filteredLines = lines.filter((line) => {
                const trimmedLine = line.trim();
                if (!trimmedLine || trimmedLine.startsWith("#")) {
                    return true; // Keep comments and empty lines
                }

                const [key] = trimmedLine.split("=", 1);
                if (key && keysToRemove.has(key?.trim())) {
                    removedCount++;
                    return false; // Remove this line
                }
                return true;
            });

            if (removedCount > 0) {
                const newEnvContent = filteredLines.join("\n");

                await Promise.all([
                    sandbox.uploadFile(".env.local", newEnvContent),
                    project.relaceRepoId && RelaceService.writeFiles(project.relaceRepoId, [
                        { path: ".env.local", code: newEnvContent },
                    ])
                ]);

                console.log(
                    `Removed ${removedCount} env variables from project ${projectId}`
                );
            }

            return { removed: true, count: removedCount };
        } catch (error) {
            console.error(`Failed to remove env vars from project ${projectId}:`, error);
            return { removed: false, count: 0 };
        }
    }

    /**
     * Get the env keys that would be set by a connection
     */
    static getEnvKeysForIntegration(integrationId: string): string[] {
        const integration = INTEGRATION_REGISTRY.find(i => i.id === integrationId);
        if (!integration?.requirements) {
            return [];
        }
        return integration.requirements.map((req) => req.envKey);
    }

    /**
     * Remove a connection's env variables from a project
     * Called when unbinding a connection
     */
    static async removeConnectionEnvFromProject(
        integrationId: string,
        projectId: string
    ) {
        const envKeys = this.getEnvKeysForIntegration(integrationId);
        if (envKeys.length === 0) {
            return { removed: true, count: 0 };
        }
        return this.removeEnvVariables(projectId, envKeys);
    }

    /**
     * Get ENV key from .env string
     */
    static getEnvKeysFromEnvString(envString: string): string[] {
        const lines = envString.split("\n");
        return lines
            .filter(
                (line) => line.trim() && !line.trim().startsWith("#") && line.includes("=")
            )
            .map((line) => (line.split("=")[0] ?? "").trim());
    }
}
