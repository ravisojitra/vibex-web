import { db } from "@/lib/db";
import { projectConnections } from "@/lib/schema";
import { eq, and, sql } from "drizzle-orm";
import { encryptCredentials, createEncryptedPayload, decryptFromStorage } from "@/lib/encryption";
import type { IntegrationDefinition } from "@vibex/types";

export interface DecryptedConnection {
    id: string;
    integrationId: string;
    credentials: Record<string, string>;
    status: "active" | "revoked" | "expired";
}

export class ConnectionService {
    /**
     * Get all connections for a specific project
     */
    static async getProjectConnections(userId: string, projectId: string) {
        const connections = await db
            .select({
                id: projectConnections.id,
                integrationId: projectConnections.integrationId,
                status: projectConnections.status,
                lastValidatedAt: projectConnections.lastValidatedAt,
                isValid: projectConnections.isValid,
                createdAt: projectConnections.createdAt,
                updatedAt: projectConnections.updatedAt,
            })
            .from(projectConnections)
            .where(
                and(
                    eq(projectConnections.userId, userId),
                    eq(projectConnections.status, "active"),
                    sql`${projectConnections.projectIds} @> ${JSON.stringify([projectId])}::jsonb`
                )
            );

        return connections;
    }

    /**
     * Get all connections for a user (across all projects)
     */
    static async getUserConnections(userId: string) {
        const connections = await db
            .select({
                id: projectConnections.id,
                integrationId: projectConnections.integrationId,
                projectIds: projectConnections.projectIds,
                status: projectConnections.status,
                lastValidatedAt: projectConnections.lastValidatedAt,
                isValid: projectConnections.isValid,
                createdAt: projectConnections.createdAt,
            })
            .from(projectConnections)
            .where(eq(projectConnections.userId, userId));

        return connections;
    }

    /**
     * Create a new connection for a project
     */
    static async createConnection(
        userId: string,
        projectId: string,
        integrationId: string,
        credentials: Record<string, string>
    ) {
        // Encrypt credentials
        const encryptionResult = encryptCredentials(credentials);
        const encryptedPayload = createEncryptedPayload(encryptionResult);

        const [connection] = await db
            .insert(projectConnections)
            .values({
                userId,
                integrationId,
                projectIds: [projectId],
                ...encryptedPayload,
            })
            .returning({
                id: projectConnections.id,
                integrationId: projectConnections.integrationId,
                status: projectConnections.status,
                createdAt: projectConnections.createdAt,
            });

        return connection;
    }

    /**
     * Get a connection with decrypted credentials
     */
    static async getConnectionWithCredentials(
        connectionId: string,
        userId: string
    ): Promise<DecryptedConnection | null> {
        const [connection] = await db
            .select()
            .from(projectConnections)
            .where(
                and(
                    eq(projectConnections.id, connectionId),
                    eq(projectConnections.userId, userId)
                )
            );

        if (!connection) return null;

        const credentials = decryptFromStorage(
            connection.encryptedCredentials,
            connection.encryptionKeyId,
            connection.encryptionIv
        );

        return {
            id: connection.id,
            integrationId: connection.integrationId,
            credentials,
            status: connection.status,
        };
    }

    /**
     * Get all decrypted connections for a project (for env sync / chat)
     */
    static async getDecryptedProjectConnections(
        userId: string,
        projectId: string
    ): Promise<DecryptedConnection[]> {
        const connections = await db
            .select()
            .from(projectConnections)
            .where(
                and(
                    eq(projectConnections.userId, userId),
                    eq(projectConnections.status, "active"),
                    sql`${projectConnections.projectIds} @> ${JSON.stringify([projectId])}::jsonb`
                )
            );

        return connections.map((conn) => ({
            id: conn.id,
            integrationId: conn.integrationId,
            credentials: decryptFromStorage(
                conn.encryptedCredentials,
                conn.encryptionKeyId,
                conn.encryptionIv
            ),
            status: conn.status,
        }));
    }

    /**
     * Update connection credentials
     */
    static async updateConnection(
        connectionId: string,
        userId: string,
        updates: {
            credentials?: Record<string, string>;
        }
    ) {
        const updateData: Record<string, any> = {
            updatedAt: new Date(),
        };

        if (updates.credentials) {
            const encryptionResult = encryptCredentials(updates.credentials);
            const encryptedPayload = createEncryptedPayload(encryptionResult);
            Object.assign(updateData, encryptedPayload);
        }

        const [connection] = await db
            .update(projectConnections)
            .set(updateData)
            .where(
                and(
                    eq(projectConnections.id, connectionId),
                    eq(projectConnections.userId, userId)
                )
            )
            .returning({
                id: projectConnections.id,
                integrationId: projectConnections.integrationId,
                projectIds: projectConnections.projectIds,
                status: projectConnections.status,
                updatedAt: projectConnections.updatedAt,
            });

        return connection;
    }

    /**
     * Remove a project from a connection's projectIds array
     * If no projects remain, delete the connection entirely
     */
    static async removeFromProject(
        connectionId: string,
        projectId: string,
        userId: string
    ) {
        // First get current projectIds
        const [connection] = await db
            .select({ projectIds: projectConnections.projectIds })
            .from(projectConnections)
            .where(
                and(
                    eq(projectConnections.id, connectionId),
                    eq(projectConnections.userId, userId)
                )
            );

        if (!connection) return null;

        const remainingProjects = connection.projectIds.filter((id) => id !== projectId);

        if (remainingProjects.length === 0) {
            // No projects left, delete the connection
            await db
                .delete(projectConnections)
                .where(eq(projectConnections.id, connectionId));
            return { deleted: true };
        }

        // Update with remaining projects
        const [updated] = await db
            .update(projectConnections)
            .set({
                projectIds: remainingProjects,
                updatedAt: new Date(),
            })
            .where(eq(projectConnections.id, connectionId))
            .returning({
                id: projectConnections.id,
                projectIds: projectConnections.projectIds,
            });

        return { deleted: false, connection: updated };
    }

    /**
     * Add a project to an existing connection (for future user-level reuse)
     */
    static async addToProject(
        connectionId: string,
        projectId: string,
        userId: string
    ) {
        const [connection] = await db
            .update(projectConnections)
            .set({
                projectIds: sql`${projectConnections.projectIds} || ${JSON.stringify([projectId])}::jsonb`,
                updatedAt: new Date(),
            })
            .where(
                and(
                    eq(projectConnections.id, connectionId),
                    eq(projectConnections.userId, userId)
                )
            )
            .returning({
                id: projectConnections.id,
                projectIds: projectConnections.projectIds,
            });

        return connection;
    }

    /**
     * Validate credentials against integration requirements
     */
    static validateCredentials(
        integration: IntegrationDefinition,
        credentials: Record<string, string>
    ): { valid: boolean; errors: string[] } {
        const errors: string[] = [];

        if (!integration.requirements) {
            return { valid: true, errors: [] };
        }

        for (const req of integration.requirements) {
            const value = credentials[req.envKey];

            if (!value) {
                errors.push(`${req.name} is required`);
                continue;
            }

            if (req.validation?.prefixes) {
                const hasValidPrefix = req.validation.prefixes.some((p) => value.startsWith(p));
                if (!hasValidPrefix) {
                    errors.push(
                        `${req.name} must start with: ${req.validation.prefixes.join(" or ")}`
                    );
                }
            }

            if (req.validation?.pattern) {
                const regex = new RegExp(req.validation.pattern);
                if (!regex.test(value)) {
                    errors.push(`${req.name} has invalid format`);
                }
            }
        }

        return { valid: errors.length === 0, errors };
    }

    /**
     * Get connection by ID (without credentials)
     */
    static async getConnection(connectionId: string, userId: string) {
        const [connection] = await db
            .select({
                id: projectConnections.id,
                integrationId: projectConnections.integrationId,
                projectIds: projectConnections.projectIds,
                status: projectConnections.status,
                lastValidatedAt: projectConnections.lastValidatedAt,
                isValid: projectConnections.isValid,
                createdAt: projectConnections.createdAt,
                updatedAt: projectConnections.updatedAt,
            })
            .from(projectConnections)
            .where(
                and(
                    eq(projectConnections.id, connectionId),
                    eq(projectConnections.userId, userId)
                )
            );

        return connection || null;
    }
}
