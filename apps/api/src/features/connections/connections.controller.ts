import type { Context } from "hono";
import { ConnectionService } from "./services/connection.service";
import { EnvSyncService } from "./services/env-sync.service";
import { db } from "@/lib/db";
import { projects } from "@/lib/schema";
import { eq, and } from "drizzle-orm";
import { checkProjectAccess, getProjectByIdAction } from "../project/project.actions";
import { INTEGRATION_REGISTRY } from "@vibex/constants";


/**
 * GET /connections/project/:projectId
 * Get all connections for a specific project
 */
export async function getProjectConnections(ctx: Context) {
    const user = ctx.get("user");
    const projectId = ctx.req.param("projectId");

    // Verify project ownership
    const project = await getProjectByIdAction(projectId)
    if (!project) {
        return ctx.json({ success: false, error: "Project not found" }, 404);
    }
    await checkProjectAccess(project, user?.id, user?.role, "write")

    const connections = await ConnectionService.getProjectConnections(user.id, projectId);

    // Enrich with integration metadata
    const enrichedConnections = connections.map((conn) => {
        const integration = INTEGRATION_REGISTRY.find(i => i.id === conn.integrationId)
        return {
            ...conn,
            integration: integration
                ? {
                    name: integration.name,
                    description: integration.description,
                    category: integration.category,
                    docsUrl: integration.docsUrl,
                }
                : null,
        };
    });

    return ctx.json({
        success: true,
        data: { connections: enrichedConnections },
    });
}

/**
 * POST /connections/project/:projectId
 * Create a new connection and bind it to a project
 */
export async function createConnection(ctx: Context) {
    const user = ctx.get("user");
    const projectId = ctx.req.param("projectId");

    const project = await getProjectByIdAction(projectId)
    if (!project) {
        return ctx.json({ success: false, error: "Project not found" }, 404);
    }
    await checkProjectAccess(project, user?.id, user?.role, "write")

    const body = await ctx.req.json();
    const { integrationId, credentials } = body;

    // Validate integration exists and is APIKEY type
    const integration = INTEGRATION_REGISTRY.find(i => i.id === integrationId);
    if (!integration) {
        return ctx.json(
            { success: false, error: "Invalid integration ID" },
            400
        );
    }
    if (integration.authType !== "APIKEY") {
        return ctx.json(
            {
                success: false,
                error: "This integration requires OAuth, not API keys",
            },
            400
        );
    }

    // Validate credentials
    const validation = ConnectionService.validateCredentials(integration, credentials);
    if (!validation.valid) {
        return ctx.json(
            { success: false, error: validation.errors.join(", ") },
            400
        );
    }

    // Create connection
    const connection = await ConnectionService.createConnection(
        user.id,
        projectId,
        integrationId,
        credentials
    );

    // Sync to .env.local
    await EnvSyncService.syncProjectEnv(projectId, user.id);

    return ctx.json({
        success: true,
        data: { connection },
    });
}

/**
 * PUT /connections/:connectionId
 * Update connection credentials
 */
export async function updateConnection(ctx: Context) {
    const user = ctx.get("user");
    const connectionId = ctx.req.param("connectionId");

    const body = await ctx.req.json();
    const { credentials } = body;

    if (!credentials) {
        return ctx.json(
            {
                success: false,
                error: "At least credentials must be provided",
            },
            400
        );
    }

    // If updating credentials, validate them
    if (credentials) {
        const existingConnection = await ConnectionService.getConnection(
            connectionId,
            user.id
        );
        if (!existingConnection) {
            return ctx.json(
                { success: false, error: "Connection not found" },
                404
            );
        }

        const integration = INTEGRATION_REGISTRY.find(i => i.id === existingConnection.integrationId);
        if (integration) {
            const validation = ConnectionService.validateCredentials(
                integration,
                credentials
            );
            if (!validation.valid) {
                return ctx.json(
                    { success: false, error: validation.errors.join(", ") },
                    400
                );
            }
        }
    }

    const connection = await ConnectionService.updateConnection(
        connectionId,
        user.id,
        { credentials }
    );

    if (!connection) {
        return ctx.json({ success: false, error: "Connection not found" }, 404);
    }

    // Sync to all bound projects
    await EnvSyncService.syncConnectionToProjects(connectionId, user.id);

    return ctx.json({
        success: true,
        data: { connection },
    });
}

/**
 * DELETE /connections/:connectionId/project/:projectId
 * Remove a connection from a project
 */
export async function removeConnectionFromProject(ctx: Context) {
    const user = ctx.get("user");
    const connectionId = ctx.req.param("connectionId");
    const projectId = ctx.req.param("projectId");

    // Get connection to find integration ID for env cleanup
    const connection = await ConnectionService.getConnection(connectionId, user.id);
    if (!connection) {
        return ctx.json({ success: false, error: "Connection not found" }, 404);
    }

    // Remove from project
    const result = await ConnectionService.removeFromProject(
        connectionId,
        projectId,
        user.id
    );

    if (!result) {
        return ctx.json({ success: false, error: "Connection not found" }, 404);
    }

    // Remove env variables from project
    await EnvSyncService.removeConnectionEnvFromProject(
        connection.integrationId,
        projectId
    );

    return ctx.json({
        success: true,
        data: {
            deleted: result.deleted,
            message: result.deleted
                ? "Connection deleted (no longer used by any project)"
                : "Connection removed from project",
        },
    });
}

/**
 * GET /connections/:connectionId
 * Get a single connection (without credentials)
 */
export async function getConnection(ctx: Context) {
    const user = ctx.get("user");
    const connectionId = ctx.req.param("connectionId");

    const connection = await ConnectionService.getConnection(connectionId, user.id);

    if (!connection) {
        return ctx.json({ success: false, error: "Connection not found" }, 404);
    }

    const integration = INTEGRATION_REGISTRY.find(i => i.id === connection.integrationId);

    return ctx.json({
        success: true,
        data: {
            connection: {
                ...connection,
                integration: integration
                    ? {
                        name: integration.name,
                        description: integration.description,
                        category: integration.category,
                        requirements: integration.requirements,
                    }
                    : null,
            },
        },
    });
}

/**
 * POST /connections/project/:projectId/sync
 * Force sync all connections to project's .env file
 */
export async function syncProjectEnv(ctx: Context) {
    const user = ctx.get("user");
    const projectId = ctx.req.param("projectId");

    // Verify project ownership
    const [project] = await db
        .select({ id: projects.id })
        .from(projects)
        .where(and(eq(projects.id, projectId), eq(projects.userId, user.id)));

    if (!project) {
        return ctx.json({ success: false, error: "Project not found" }, 404);
    }

    const result = await EnvSyncService.syncProjectEnv(projectId, user.id);

    return ctx.json({
        success: true,
        data: result,
    });
}
