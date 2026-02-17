import { Hono } from "hono";
import * as ConnectionsController from "./connections.controller";
import * as IntegrationsController from "./integrations.controller";
import { requireAuth } from "@/middleware";

const connectionsRouter = new Hono();

connectionsRouter.use("*", requireAuth);
// ============================================================================
// API Key Connections
// ============================================================================

// Get all connections for a project
connectionsRouter.get("/project/:projectId", ConnectionsController.getProjectConnections);

// Create a new connection for a project
connectionsRouter.post("/project/:projectId", ConnectionsController.createConnection);

// Sync project's .env file with all connections
connectionsRouter.post("/project/:projectId/sync", ConnectionsController.syncProjectEnv);

// Get a specific connection
connectionsRouter.get("/:connectionId", ConnectionsController.getConnection);

// Update a connection's credentials
connectionsRouter.put("/:connectionId", ConnectionsController.updateConnection);

// Remove a connection from a project
connectionsRouter.delete("/:connectionId/project/:projectId", ConnectionsController.removeConnectionFromProject);

// ============================================================================
// OAuth Integrations
// ============================================================================

// Get user's OAuth integrations
connectionsRouter.get("/integrations/user", IntegrationsController.getUserIntegrations);

// Get OAuth integrations for a project
connectionsRouter.get("/integrations/project/:projectId", IntegrationsController.getProjectIntegrations);

// Initiate OAuth flow
connectionsRouter.get("/integrations/:integrationId/connect", IntegrationsController.initiateOAuth);

// OAuth callback (no auth required - callback from external service)
connectionsRouter.get("/integrations/:integrationId/callback", IntegrationsController.handleOAuthCallback);

// Bind an OAuth integration to a project
connectionsRouter.post("/integrations/:integrationId/project/:projectId", IntegrationsController.bindIntegrationToProject);

// Unbind an OAuth integration from a project
connectionsRouter.delete("/integrations/:integrationId/project/:projectId", IntegrationsController.unbindIntegrationFromProject);

// Disconnect/revoke an OAuth integration entirely
connectionsRouter.delete("/integrations/:integrationId", IntegrationsController.disconnectIntegration);

export { connectionsRouter };
