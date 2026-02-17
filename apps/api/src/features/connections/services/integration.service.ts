import { db } from "@/lib/db";
import { projectIntegrations } from "@/lib/schema";
import { eq, and, sql } from "drizzle-orm";
import { INTEGRATION_REGISTRY } from "@vibex/constants";
import crypto from "crypto";
import type { IntegrationMetadata } from "@vibex/types";

// =============================================================================
// Types
// =============================================================================

/** OAuth metadata from MCP server discovery */
interface MCPOAuthMetadata {
    authorization_endpoint: string;
    token_endpoint: string;
    registration_endpoint?: string;
    scopes_supported?: string[];
}

/** Client registration response from MCP server */
interface MCPClientRegistration {
    client_id: string;
    client_secret?: string;
    redirect_uris: string[];
}

/** PKCE data stored during OAuth flow */
interface PKCEData {
    codeVerifier: string;
    clientId?: string;
    expiresAt: number;
}

/** Token response from MCP server */
interface MCPTokenResponse {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    // Notion-specific
    workspace_id?: string;
    workspace_name?: string;
    bot_id?: string;
    owner?: {
        workspace?: { id?: string; name?: string };
        user?: { id?: string; name?: string };
    };
    // Linear-specific
    actor?: { id?: string; name?: string; email?: string };
    organization?: { id?: string; name?: string };
}

/** Normalized token data for storage */
export interface NormalizedTokens {
    accessToken: string;
    refreshToken?: string;
    expiresIn?: number;
    metadata: IntegrationMetadata;
}

/** Integration with decrypted tokens */
export interface DecryptedIntegration {
    id: string;
    integrationId: string;
    accessToken: string;
    refreshToken: string | null;
    tokenExpiresAt: Date | null;
    metadata: IntegrationMetadata;
    status: "active" | "revoked" | "expired";
}

// =============================================================================
// TODO: In-Memory Caches (use Redis in production)
// =============================================================================

const mcpMetadataCache = new Map<string, { metadata: MCPOAuthMetadata; expiresAt: number }>();
const mcpClientCache = new Map<string, { registration: MCPClientRegistration; expiresAt: number }>();
const pkceStore = new Map<string, PKCEData>();

// Cache TTLs
const METADATA_CACHE_TTL = 60 * 60 * 1000; // 1 hour
const CLIENT_CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours
const PKCE_TTL = 10 * 60 * 1000; // 10 minutes

// =============================================================================
// PKCE Utilities
// =============================================================================

/**
 * Generate cryptographically secure code verifier for PKCE
 */
function generateCodeVerifier(): string {
    return crypto.randomBytes(32).toString("base64url");
}

/**
 * Generate code challenge from verifier using SHA-256
 */
function generateCodeChallenge(verifier: string): string {
    return crypto.createHash("sha256").update(verifier).digest("base64url");
}

/**
 * Store PKCE data for OAuth state
 */
function storePKCE(state: string, codeVerifier: string, clientId?: string): void {
    pkceStore.set(state, {
        codeVerifier,
        clientId,
        expiresAt: Date.now() + PKCE_TTL,
    });
}

/**
 * Retrieve and consume PKCE data for state
 */
function consumePKCE(state: string): { codeVerifier: string; clientId?: string } | null {
    const data = pkceStore.get(state);
    pkceStore.delete(state);

    if (!data || data.expiresAt < Date.now()) {
        return null;
    }

    return { codeVerifier: data.codeVerifier, clientId: data.clientId };
}

// =============================================================================
// MCP OAuth Discovery & Registration
// =============================================================================

/**
 * Discover OAuth endpoints from MCP server metadata
 * Per MCP 2025-03-26 spec: GET /.well-known/oauth-authorization-server
 */
async function discoverMCPMetadata(serverUrl: string): Promise<MCPOAuthMetadata> {
    const cached = mcpMetadataCache.get(serverUrl);
    if (cached && cached.expiresAt > Date.now()) {
        return cached.metadata;
    }

    const url = new URL(serverUrl);
    const baseUrl = `${url.protocol}//${url.host}`;
    const metadataUrl = `${baseUrl}/.well-known/oauth-authorization-server`;

    try {
        const response = await fetch(metadataUrl, {
            headers: { "Accept": "application/json" },
        });

        if (response.ok) {
            const metadata = await response.json() as MCPOAuthMetadata;
            mcpMetadataCache.set(serverUrl, { metadata, expiresAt: Date.now() + METADATA_CACHE_TTL });
            return metadata;
        }
    } catch {
        // Fall through to defaults
    }

    // Default endpoints per MCP spec
    const defaultMetadata: MCPOAuthMetadata = {
        authorization_endpoint: `${baseUrl}/authorize`,
        token_endpoint: `${baseUrl}/token`,
        registration_endpoint: `${baseUrl}/register`,
    };

    mcpMetadataCache.set(serverUrl, { metadata: defaultMetadata, expiresAt: Date.now() + METADATA_CACHE_TTL });
    return defaultMetadata;
}

/**
 * Register as OAuth client via Dynamic Client Registration (RFC 7591)
 */
async function registerMCPClient(
    registrationEndpoint: string,
    redirectUri: string,
    clientName = "VibeAgent"
): Promise<MCPClientRegistration | null> {
    const cacheKey = `${registrationEndpoint}:${redirectUri}`;
    const cached = mcpClientCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
        return cached.registration;
    }

    try {
        const response = await fetch(registrationEndpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                client_name: clientName,
                redirect_uris: [redirectUri],
                grant_types: ["authorization_code", "refresh_token"],
                response_types: ["code"],
                token_endpoint_auth_method: "none",
            }),
        });

        if (!response.ok) {
            console.error("[MCP] Client registration failed:", await response.text());
            return null;
        }

        const registration = await response.json() as MCPClientRegistration;
        mcpClientCache.set(cacheKey, { registration, expiresAt: Date.now() + CLIENT_CACHE_TTL });
        return registration;
    } catch (error) {
        console.error("[MCP] Client registration error:", error);
        return null;
    }
}

/**
 * Normalize token response from different MCP providers
 */
function normalizeTokenResponse(integrationId: string, data: MCPTokenResponse): NormalizedTokens {
    const metadata: IntegrationMetadata = {
        mcpServerUrl: INTEGRATION_REGISTRY.find(i => i.id === integrationId)?.mcpConfig?.serverUrl,
    };

    // Notion-specific fields
    if (data.workspace_id || data.owner?.workspace) {
        metadata.workspaceId = data.workspace_id || data.owner?.workspace?.id;
        metadata.workspaceName = data.workspace_name || data.owner?.workspace?.name;
    }
    if (data.bot_id) {
        metadata.botId = data.bot_id;
    }

    // Linear-specific fields
    if (data.actor) {
        metadata.userId = data.actor.id;
        metadata.userName = data.actor.name;
        metadata.userEmail = data.actor.email;
    }
    if (data.organization) {
        metadata.workspaceId = data.organization.id;
        metadata.workspaceName = data.organization.name;
    }

    return {
        accessToken: data.access_token || "",
        refreshToken: data.refresh_token,
        expiresIn: data.expires_in,
        metadata,
    };
}

// =============================================================================
// Integration Service
// =============================================================================

export class IntegrationService {
    // =========================================================================
    // Query Methods
    // =========================================================================

    /**
     * Get all active integrations for a project
     */
    static async getProjectIntegrations(userId: string, projectId: string) {
        return db
            .select({
                id: projectIntegrations.id,
                integrationId: projectIntegrations.integrationId,
                metadata: projectIntegrations.metadata,
                tokenExpiresAt: projectIntegrations.tokenExpiresAt,
                status: projectIntegrations.status,
                connectedAt: projectIntegrations.connectedAt,
            })
            .from(projectIntegrations)
            .where(
                and(
                    eq(projectIntegrations.userId, userId),
                    eq(projectIntegrations.status, "active"),
                    sql`${projectIntegrations.projectIds} @> ${JSON.stringify([projectId])}::jsonb`
                )
            );
    }

    /**
     * Get all integrations for a user
     */
    static async getUserIntegrations(userId: string) {
        return db
            .select({
                id: projectIntegrations.id,
                integrationId: projectIntegrations.integrationId,
                projectIds: projectIntegrations.projectIds,
                metadata: projectIntegrations.metadata,
                tokenExpiresAt: projectIntegrations.tokenExpiresAt,
                status: projectIntegrations.status,
                connectedAt: projectIntegrations.connectedAt,
            })
            .from(projectIntegrations)
            .where(eq(projectIntegrations.userId, userId));
    }

    /**
     * Get user's integration for a specific service
     */
    static async getUserIntegrationByType(userId: string, integrationId: string) {
        const [integration] = await db
            .select()
            .from(projectIntegrations)
            .where(
                and(
                    eq(projectIntegrations.userId, userId),
                    eq(projectIntegrations.integrationId, integrationId)
                )
            );
        return integration || null;
    }

    /**
     * Get integration with decrypted tokens
     */
    static async getDecryptedIntegration(
        integrationDbId: string,
        userId: string
    ): Promise<DecryptedIntegration | null> {
        const [integration] = await db
            .select()
            .from(projectIntegrations)
            .where(
                and(
                    eq(projectIntegrations.id, integrationDbId),
                    eq(projectIntegrations.userId, userId)
                )
            );

        if (!integration) return null;

        return {
            id: integration.id,
            integrationId: integration.integrationId,
            accessToken: integration.accessToken,
            refreshToken: integration.refreshToken,
            tokenExpiresAt: integration.tokenExpiresAt,
            metadata: integration.metadata as IntegrationMetadata,
            status: integration.status,
        };
    }

    /**
     * Get all decrypted integrations for a project
     */
    static async getDecryptedProjectIntegrations(
        userId: string,
        projectId: string
    ): Promise<DecryptedIntegration[]> {
        const integrations = await db
            .select()
            .from(projectIntegrations)
            .where(
                and(
                    eq(projectIntegrations.userId, userId),
                    eq(projectIntegrations.status, "active"),
                    sql`${projectIntegrations.projectIds} @> ${JSON.stringify([projectId])}::jsonb`
                )
            );

        return integrations.map((i) => ({
            id: i.id,
            integrationId: i.integrationId,
            accessToken: i.accessToken,
            refreshToken: i.refreshToken,
            tokenExpiresAt: i.tokenExpiresAt,
            metadata: i.metadata as IntegrationMetadata,
            status: i.status,
        }));
    }

    // =========================================================================
    // Mutation Methods
    // =========================================================================

    /**
     * Save OAuth tokens after successful authorization
     */
    static async saveOAuthTokens(
        userId: string,
        integrationId: string,
        tokens: NormalizedTokens,
        projectId?: string
    ) {
        const tokenExpiresAt = tokens.expiresIn
            ? new Date(Date.now() + tokens.expiresIn * 1000)
            : null;

        const existing = await this.getUserIntegrationByType(userId, integrationId);

        if (existing) {
            // Merge metadata with existing
            const mergedMetadata = { ...existing.metadata as IntegrationMetadata, ...tokens.metadata };

            const [updated] = await db
                .update(projectIntegrations)
                .set({
                    accessToken: tokens.accessToken,
                    refreshToken: tokens.refreshToken ?? existing.refreshToken,
                    tokenExpiresAt,
                    metadata: mergedMetadata,
                    status: "active",
                    revokedAt: null,
                    updatedAt: new Date(),
                    // Add project if provided and not already bound
                    ...(projectId && !existing.projectIds.includes(projectId)
                        ? { projectIds: [...existing.projectIds, projectId] }
                        : {}),
                })
                .where(eq(projectIntegrations.id, existing.id))
                .returning();

            return updated;
        }

        // Create new integration
        const [created] = await db
            .insert(projectIntegrations)
            .values({
                userId,
                integrationId,
                projectIds: projectId ? [projectId] : [],
                accessToken: tokens.accessToken,
                refreshToken: tokens.refreshToken ?? null,
                tokenExpiresAt,
                metadata: tokens.metadata,
            })
            .returning();

        return created;
    }

    /**
     * Bind integration to a project
     */
    static async bindToProject(integrationDbId: string, projectId: string, userId: string) {
        const [updated] = await db
            .update(projectIntegrations)
            .set({
                projectIds: sql`${projectIntegrations.projectIds} || ${JSON.stringify([projectId])}::jsonb`,
                updatedAt: new Date(),
            })
            .where(
                and(
                    eq(projectIntegrations.id, integrationDbId),
                    eq(projectIntegrations.userId, userId)
                )
            )
            .returning({ id: projectIntegrations.id, projectIds: projectIntegrations.projectIds });

        return updated;
    }

    /**
     * Unbind integration from a project
     */
    static async unbindFromProject(integrationDbId: string, projectId: string, userId: string) {
        const [integration] = await db
            .select({ projectIds: projectIntegrations.projectIds })
            .from(projectIntegrations)
            .where(
                and(
                    eq(projectIntegrations.id, integrationDbId),
                    eq(projectIntegrations.userId, userId)
                )
            );

        if (!integration) return null;

        const [updated] = await db
            .update(projectIntegrations)
            .set({
                projectIds: integration.projectIds.filter((id) => id !== projectId),
                updatedAt: new Date(),
            })
            .where(eq(projectIntegrations.id, integrationDbId))
            .returning({ id: projectIntegrations.id, projectIds: projectIntegrations.projectIds });

        return updated;
    }

    /**
     * Revoke/disconnect an integration
     */
    static async revokeIntegration(integrationDbId: string, userId: string) {
        const [revoked] = await db
            .update(projectIntegrations)
            .set({
                status: "revoked",
                revokedAt: new Date(),
                projectIds: [],
                updatedAt: new Date(),
            })
            .where(
                and(
                    eq(projectIntegrations.id, integrationDbId),
                    eq(projectIntegrations.userId, userId)
                )
            )
            .returning();

        return revoked;
    }

    // =========================================================================
    // Token Utilities
    // =========================================================================

    /**
     * Check if token needs refresh (expired or expiring within 5 minutes)
     */
    static isTokenExpired(tokenExpiresAt: Date | null): boolean {
        if (!tokenExpiresAt) return false;
        return tokenExpiresAt < new Date(Date.now() + 5 * 60 * 1000);
    }

    // =========================================================================
    // MCP OAuth Flow
    // =========================================================================

    /**
     * Generate MCP OAuth authorization URL
     */
    static async getMCPOAuthUrl(
        integrationId: string,
        state: string,
        redirectUri: string
    ): Promise<{ url: string } | null> {
        const integration = INTEGRATION_REGISTRY.find((i) => i.id === integrationId);
        if (!integration?.mcpConfig || integration.authType !== "OAUTH_MCP") {
            return null;
        }

        try {
            const metadata = await discoverMCPMetadata(integration.mcpConfig.serverUrl);

            // Dynamic client registration
            let clientId: string | undefined;
            if (metadata.registration_endpoint) {
                const registration = await registerMCPClient(metadata.registration_endpoint, redirectUri);
                clientId = registration?.client_id;
            }

            // Generate PKCE
            const codeVerifier = generateCodeVerifier();
            const codeChallenge = generateCodeChallenge(codeVerifier);
            storePKCE(state, codeVerifier, clientId);

            // Build authorization URL
            const params = new URLSearchParams({
                response_type: "code",
                redirect_uri: redirectUri,
                state,
                code_challenge: codeChallenge,
                code_challenge_method: "S256",
            });

            if (clientId) {
                params.set("client_id", clientId);
            }

            if (integration.mcpConfig.scopes?.length) {
                params.set("scope", integration.mcpConfig.scopes.join(" "));
            }

            return { url: `${metadata.authorization_endpoint}?${params.toString()}` };
        } catch (error) {
            console.error("[MCP] Failed to generate OAuth URL:", error);
            return null;
        }
    }

    /**
     * Exchange authorization code for tokens
     */
    static async exchangeMCPCodeForTokens(
        integrationId: string,
        code: string,
        redirectUri: string,
        state: string
    ): Promise<NormalizedTokens | null> {
        const integration = INTEGRATION_REGISTRY.find((i) => i.id === integrationId);
        if (!integration?.mcpConfig || integration.authType !== "OAUTH_MCP") {
            return null;
        }

        const pkceData = consumePKCE(state);
        if (!pkceData) {
            console.error("[MCP] PKCE data not found for state");
            return null;
        }

        try {
            const metadata = await discoverMCPMetadata(integration.mcpConfig.serverUrl);

            const tokenParams: Record<string, string> = {
                grant_type: "authorization_code",
                code,
                redirect_uri: redirectUri,
                code_verifier: pkceData.codeVerifier,
            };

            if (pkceData.clientId) {
                tokenParams.client_id = pkceData.clientId;
            }

            const response = await fetch(metadata.token_endpoint, {
                method: "POST",
                headers: { "Content-Type": "application/x-www-form-urlencoded" },
                body: new URLSearchParams(tokenParams).toString(),
            });

            if (!response.ok) {
                const error = await response.text();
                console.error(`[MCP] Token exchange failed for ${integrationId}:`, error);
                return null;
            }

            const data = await response.json() as MCPTokenResponse;
            return normalizeTokenResponse(integrationId, data);
        } catch (error) {
            console.error("[MCP] Token exchange error:", error);
            return null;
        }
    }
}
