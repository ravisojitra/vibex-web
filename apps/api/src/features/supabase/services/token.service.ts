import { db } from "@/lib/db";
import { supabaseConnections, type ProjectDatabaseBinding, type SupabaseConnection } from "@/lib/schema";
import { eq, and, isNull } from "drizzle-orm";
import { SUPABASE_OAUTH_CONFIG } from "../config/oauth.config";
import type { SupabaseOrganization } from "./management.service";
import { ProjectDatabaseBindingService } from "./binding.service";

export class SupabaseConnectionService {
  /**
   * Exchange OAuth code for tokens
   */
  static async exchangeCodeForTokens(code: string): Promise<{
    access_token: string;
    refresh_token: string;
    expires_in: number;
  }> {
    const response = await fetch(SUPABASE_OAUTH_CONFIG.tokenUrl, {
      method: "POST",
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: SUPABASE_OAUTH_CONFIG.redirectUri,
        client_id: SUPABASE_OAUTH_CONFIG.clientId!,
        client_secret: SUPABASE_OAUTH_CONFIG.clientSecret!,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`OAuth token exchange failed: ${error}`);
    }

    return response.json();
  }

  /**
   * Get connection by ID
   */
  static async getActiveConnections(userId: string): Promise<SupabaseConnection[]> {
    const connections = await db
      .select()
      .from(supabaseConnections)
      .where(and(eq(supabaseConnections.userId, userId), isNull(supabaseConnections.revokedAt)))

    return connections || [];
  }

  /**
   * Get active (non-revoked) connection for a user
   */
  static async getActiveConnectionById(userId: string, connectionId: string): Promise<SupabaseConnection | null> {
    const [connection] = await db
      .select()
      .from(supabaseConnections)
      .where(
        and(
          eq(supabaseConnections.userId, userId),
          eq(supabaseConnections.id, connectionId),
          isNull(supabaseConnections.revokedAt)
        )
      )
      .limit(1);

    return connection || null;
  }

  /**
  * Get active (non-revoked) connection for a user
  */
  static async getActiveConnectionByOrgId(userId: string, organizationId: string): Promise<SupabaseConnection | null> {
    const [connection] = await db
      .select()
      .from(supabaseConnections)
      .where(
        and(
          eq(supabaseConnections.userId, userId),
          eq(supabaseConnections.organizationId, organizationId),
          isNull(supabaseConnections.revokedAt)
        )
      )
      .limit(1);

    return connection || null;
  }

  /**
  * Get valid access token (auto-refresh if needed)
  */
  static async getValidAccessToken(userId: string, organizationId: string): Promise<string> {
    const connection = await this.getActiveConnectionByOrgId(userId, organizationId);

    if (!connection) {
      throw new Error("No active Supabase connection found for user");
    }

    // Check if token is expired or will expire in next 5 minutes
    const now = new Date();
    const expiresAt = connection.tokenExpiresAt;
    const bufferMs = 5 * 60 * 1000; // 5 minutes

    if (!expiresAt || expiresAt.getTime() - now.getTime() < bufferMs) {
      // Token expired or expiring soon - refresh it
      if (!connection.refreshToken) {
        throw new Error("No refresh token available - user must re-authenticate");
      }

      try {
        const newTokens = await this.refreshAccessToken(connection.refreshToken);

        // Update tokens in database
        await db
          .update(supabaseConnections)
          .set({
            accessToken: newTokens.access_token,
            refreshToken: newTokens.refresh_token || connection.refreshToken,
            tokenExpiresAt: new Date(Date.now() + newTokens.expires_in * 1000),
            updatedAt: new Date(),
          })
          .where(eq(supabaseConnections.id, connection.id));

        return newTokens.access_token;
      } catch (error) {
        // If refresh fails, mark connection as revoked
        await this.revokeConnection(userId, connection.id);
        throw new Error("Failed to refresh token - user must re-authenticate");
      }
    }

    return connection.accessToken;
  }

  /**
   * Refresh access token using refresh token
   */
  private static async refreshAccessToken(refreshToken: string): Promise<{
    access_token: string;
    refresh_token: string | null;
    expires_in: number;
  }> {
    const response = await fetch(SUPABASE_OAUTH_CONFIG.tokenUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: 'application/json',
        Authorization: `Basic ${btoa(`${SUPABASE_OAUTH_CONFIG.clientId}:${SUPABASE_OAUTH_CONFIG.clientSecret}`)}`,
      },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to refresh token: ${error}`);
    }

    return response.json();
  }

  /**
  * Store OAuth tokens for a user
  */
  static async storeConnection(
    userId: string,
    accessToken: string,
    refreshToken: string | null,
    expiresIn: number,
    organizations: SupabaseOrganization[]
  ): Promise<void> {
    const tokenExpiresAt = new Date(Date.now() + expiresIn * 1000);

    await Promise.all(organizations.map(org =>
      db.insert(supabaseConnections).values({
        userId,
        organizationId: org.id,
        organizationName: org.name,
        accessToken,
        refreshToken,
        tokenExpiresAt,
      }).onConflictDoUpdate({
        target: [supabaseConnections.userId, supabaseConnections.organizationId],
        set: {
          accessToken,
          refreshToken,
          tokenExpiresAt,
          organizationName: org.name,
          updatedAt: new Date(),
        }
      })
    ));
    return;
  }

  /**
   * Check if user has an active Supabase connection
   */
  static async isConnected(userId: string, organizationId: string): Promise<boolean> {
    const connection = await this.getActiveConnectionById(userId, organizationId);
    return !!connection;
  }

  /**
   * Revoke (disconnect) Supabase connection for a user
   */
  static async revokeConnection(userId: string, connectionId: string): Promise<void> {
    await db
      .update(supabaseConnections)
      .set({
        revokedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(supabaseConnections.userId, userId),
          eq(supabaseConnections.id, connectionId),
          isNull(supabaseConnections.revokedAt)
        )
      );
  }

  static async getValidAccessTokenForProject(userId: string, projectBindings: ProjectDatabaseBinding): Promise<string> {
    let accessToken = null;

    if (ProjectDatabaseBindingService.isPlatformManaged(projectBindings)) {
      accessToken = process.env.SUPABASE_MANAGEMENT_API_TOKEN;
    } else {
      const connection = await this.getActiveConnectionById(userId, projectBindings.supabaseConnectionId);
      accessToken = await this.getValidAccessToken(userId, connection.organizationId);
    }

    return accessToken;
  }
}
