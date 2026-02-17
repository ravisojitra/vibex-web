import type { Context } from "hono";
import { IntegrationService } from "./services/integration.service";
import { EnvSyncService } from "./services/env-sync.service";
import { db } from "@/lib/db";
import { projects } from "@/lib/schema";
import { eq, and } from "drizzle-orm";
import crypto from "crypto";
import { INTEGRATION_REGISTRY } from "@vibex/constants";

// Store OAuth state for CSRF protection (in production, use Redis)
const oauthStateStore = new Map<string, { userId: string; projectId?: string; integrationId: string; expiresAt: number }>();

/**
 * GET /connections/integrations/project/:projectId
 * Get all OAuth integrations for a specific project
 */
export async function getProjectIntegrations(ctx: Context) {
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

    const integrations = await IntegrationService.getProjectIntegrations(
        user.id,
        projectId
    );

    // Enrich with integration metadata
    const enrichedIntegrations = integrations.map((int) => {
        const integration = INTEGRATION_REGISTRY.find(i => i.id === int.integrationId);
        return {
            ...int,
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
        data: { integrations: enrichedIntegrations },
    });
}

/**
 * GET /connections/integrations/user
 * Get all OAuth integrations for the current user
 */
export async function getUserIntegrations(ctx: Context) {
    const user = ctx.get("user");

    const integrations = await IntegrationService.getUserIntegrations(user.id);

    // Enrich with integration metadata
    const enrichedIntegrations = integrations.map((int) => {
        const integration = INTEGRATION_REGISTRY.find(i => i.id === int.integrationId);
        return {
            ...int,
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
        data: { integrations: enrichedIntegrations },
    });
}

/**
 * GET /connections/integrations/:integrationId/connect
 * Initiate OAuth flow for an integration
 */
export async function initiateOAuth(ctx: Context) {
    const user = ctx.get("user");
    const integrationId = ctx.req.param("integrationId");
    const projectId = ctx.req.query("projectId");

    const integration = INTEGRATION_REGISTRY.find(i => i.id === integrationId);
    if (!integration) {
        return ctx.json({ success: false, error: "Integration not found" }, 404);
    }
    if (integration.authType !== "OAUTH_MCP") {
        return ctx.json(
            { success: false, error: "This integration does not use OAuth" },
            400
        );
    }

    // Generate state for CSRF protection
    const state = crypto.randomUUID();

    // Build callback URL
    const baseUrl = process.env.BETTER_AUTH_URL || "http://localhost:3001";
    const callbackUrl = `${baseUrl}/connections/integrations/${integrationId}/callback`;

    // Generate MCP OAuth URL with metadata discovery and PKCE
    const mcpResult = await IntegrationService.getMCPOAuthUrl(
        integrationId,
        state,
        callbackUrl
    );

    if (!mcpResult) {
        return ctx.json(
            { success: false, error: "Failed to generate OAuth URL" },
            500
        );
    }

    // Store state with expiration (10 minutes)
    oauthStateStore.set(state, {
        userId: user.id,
        projectId,
        integrationId,
        expiresAt: Date.now() + 10 * 60 * 1000,
    });

    return ctx.json({
        success: true,
        data: { url: mcpResult.url, state },
    });
}

/**
 * GET /connections/integrations/:integrationId/callback
 * Handle OAuth callback
 */
export async function handleOAuthCallback(ctx: Context) {
    const integrationId = ctx.req.param("integrationId");
    const code = ctx.req.query("code");
    const state = ctx.req.query("state");
    const error = ctx.req.query("error");
    const errorDescription = ctx.req.query("error_description");

    const frontendUrl = process.env.FRONT_END_URL || "http://localhost:3000";

    if (error) {
        const errorMsg = errorDescription || error;
        return ctx.redirect(
            `${frontendUrl}/connect-popup?error=${encodeURIComponent(errorMsg)}&state=${state || ""}`
        );
    }

    if (!code || !state) {
        return ctx.redirect(
            `${frontendUrl}/connect-popup?error=missing_code_or_state&state=${state || ""}`
        );
    }

    // Validate state
    const storedState = oauthStateStore.get(state);
    if (!storedState || storedState.expiresAt < Date.now()) {
        oauthStateStore.delete(state);
        return ctx.redirect(
            `${frontendUrl}/connect-popup?error=invalid_or_expired_state&state=${state}`
        );
    }

    // Note: Don't delete state here - MCP OAuth needs it for PKCE verification
    // State will be cleaned up after successful token exchange

    const integration = INTEGRATION_REGISTRY.find(i => i.id === integrationId);
    if (!integration) {
        return ctx.redirect(
            `${frontendUrl}/connect-popup?error=integration_not_found&state=${state}`
        );
    }

    // Only MCP OAuth is supported
    if (integration.authType !== "OAUTH_MCP" || !integration.mcpConfig) {
        oauthStateStore.delete(state);
        return ctx.redirect(
            `${frontendUrl}/connect-popup?error=unsupported_auth_type&state=${state}`
        );
    }

    try {
        const baseUrl = process.env.BETTER_AUTH_URL || "http://localhost:3001";
        const callbackUrl = `${baseUrl}/connections/integrations/${integrationId}/callback`;

        // Exchange code for tokens using MCP OAuth with PKCE
        const tokens = await IntegrationService.exchangeMCPCodeForTokens(
            integrationId,
            code,
            callbackUrl,
            state
        );

        if (!tokens) {
            oauthStateStore.delete(state);
            return ctx.redirect(
                `${frontendUrl}/connect-popup?error=token_exchange_failed&state=${state}`
            );
        }

        // Save tokens (tokens already in NormalizedTokens format from service)
        await IntegrationService.saveOAuthTokens(
            storedState.userId,
            integrationId,
            tokens,
            storedState.projectId
        );

        // Sync OAuth tokens to .env.local if bound to a project
        if (storedState.projectId) {
            await EnvSyncService.syncProjectEnv(storedState.projectId, storedState.userId);
        }

        // Clean up state after successful exchange
        oauthStateStore.delete(state);

        return ctx.redirect(
            `${frontendUrl}/connect-popup?integration=${integrationId}&success=true&state=${state}`
        );
    } catch (err) {
        console.error("OAuth callback error:", err);
        oauthStateStore.delete(state);
        return ctx.redirect(
            `${frontendUrl}/connect-popup?error=token_exchange_failed&state=${state}`
        );
    }
}

/**
 * POST /connections/integrations/:integrationId/project/:projectId
 * Bind an existing OAuth integration to a project
 */
export async function bindIntegrationToProject(ctx: Context) {
    const user = ctx.get("user");
    const integrationId = ctx.req.param("integrationId");
    const projectId = ctx.req.param("projectId");

    // Verify project ownership
    const [project] = await db
        .select({ id: projects.id })
        .from(projects)
        .where(and(eq(projects.id, projectId), eq(projects.userId, user.id)));

    if (!project) {
        return ctx.json({ success: false, error: "Project not found" }, 404);
    }

    // Get user's integration for this service
    const userIntegration = await IntegrationService.getUserIntegrationByType(
        user.id,
        integrationId
    );

    if (!userIntegration) {
        return ctx.json(
            {
                success: false,
                error: "Integration not connected. Please connect first.",
            },
            400
        );
    }

    // Check if already bound to this project
    if (userIntegration.projectIds.includes(projectId)) {
        return ctx.json({
            success: true,
            data: { message: "Integration already bound to this project" },
        });
    }

    // Bind to project
    const result = await IntegrationService.bindToProject(
        userIntegration.id,
        projectId,
        user.id
    );

    // Sync OAuth tokens to .env.local
    await EnvSyncService.syncProjectEnv(projectId, user.id);

    return ctx.json({
        success: true,
        data: { integration: result },
    });
}

/**
 * DELETE /connections/integrations/:integrationId/project/:projectId
 * Unbind an OAuth integration from a project
 */
export async function unbindIntegrationFromProject(ctx: Context) {
    const user = ctx.get("user");
    const integrationId = ctx.req.param("integrationId");
    const projectId = ctx.req.param("projectId");

    // Get user's integration for this service
    const userIntegration = await IntegrationService.getUserIntegrationByType(
        user.id,
        integrationId
    );

    if (!userIntegration) {
        return ctx.json({ success: false, error: "Integration not found" }, 404);
    }

    // Unbind from project
    const result = await IntegrationService.unbindFromProject(
        userIntegration.id,
        projectId,
        user.id
    );

    return ctx.json({
        success: true,
        data: {
            integration: result,
            message: "Integration unbound from project",
        },
    });
}

/**
 * DELETE /connections/integrations/:integrationId
 * Disconnect/revoke an OAuth integration entirely
 */
export async function disconnectIntegration(ctx: Context) {
    const user = ctx.get("user");
    const integrationId = ctx.req.param("integrationId");

    // Get user's integration for this service
    const userIntegration = await IntegrationService.getUserIntegrationByType(
        user.id,
        integrationId
    );

    if (!userIntegration) {
        return ctx.json({ success: false, error: "Integration not found" }, 404);
    }

    // Revoke integration
    const result = await IntegrationService.revokeIntegration(
        userIntegration.id,
        user.id
    );

    return ctx.json({
        success: true,
        data: {
            integration: result,
            message: "Integration disconnected",
        },
    });
}
