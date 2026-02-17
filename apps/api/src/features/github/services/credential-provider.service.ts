import { db } from "@/lib/db";
import { userConfig } from "@/lib/schema";
import { eq } from "drizzle-orm";
import { GITHUB_APP_CONFIG } from "../config/app.config";
import { GITHUB_OAUTH_CONFIG } from "../config/oauth.config";
import jwt from "jsonwebtoken"

/**
 * Unified Credential Provider Service
 * Handles ALL token operations with automatic refresh and expiry management
 * NEVER requires user to re-authenticate
 */

export interface GitCredentials {
  username: string;
  token: string;
  type: "admin" | "user-oauth" | "user-installation";
}

export class CredentialProviderService {
  /**
   * Get valid OAuth access token for user
   * Automatically refreshes if expired
   * Used for: Creating repos, API calls that need user permissions
   */
  static async getUserOAuthToken(userId: string): Promise<string> {
    const [config] = await db
      .select()
      .from(userConfig)
      .where(eq(userConfig.userId, userId))
      .limit(1);

    if (!config?.githubUserAccessToken) {
      throw new Error("GitHub not connected. User needs to connect GitHub first.");
    }

    // Check if token is expired
    const now = new Date();
    const expiresAt = config.githubUserTokenExpiresAt;

    if (expiresAt && now >= expiresAt) {
      console.log("OAuth token expired, refreshing...");

      if (!config.githubUserRefreshToken) {
        throw new Error("No refresh token available. User needs to reconnect GitHub.");
      }

      // Refresh the OAuth token
      const newToken = await this.refreshOAuthToken(
        userId,
        config.githubUserRefreshToken
      );
      return newToken;
    }

    // Token is still valid
    return config.githubUserAccessToken;
  }

  /**
   * Refresh OAuth access token using refresh token
   * Stores new tokens in database
   */
  private static async refreshOAuthToken(
    userId: string,
    refreshToken: string
  ): Promise<string> {
    try {
      const response = await fetch(GITHUB_OAUTH_CONFIG.tokenUrl, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          client_id: GITHUB_APP_CONFIG.clientId,
          client_secret: GITHUB_APP_CONFIG.clientSecret,
          refresh_token: refreshToken,
          grant_type: "refresh_token",
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          `Failed to refresh OAuth token: ${errorData.error || response.statusText}`
        );
      }

      const data = await response.json();

      if (data.error) {
        throw new Error(`GitHub OAuth error: ${data.error_description || data.error}`);
      }

      // Calculate new expiration time
      const expiresAt = new Date();
      if (data.expires_in) {
        expiresAt.setSeconds(expiresAt.getSeconds() + data.expires_in);
      } else {
        expiresAt.setHours(expiresAt.getHours() + 8); // Default 8 hours
      }

      // Update database with new tokens
      await db
        .update(userConfig)
        .set({
          githubUserAccessToken: data.access_token,
          githubUserRefreshToken: data.refresh_token || refreshToken, // Keep old if new not provided
          githubUserTokenExpiresAt: expiresAt,
        })
        .where(eq(userConfig.userId, userId));

      console.log("✅ OAuth token refreshed successfully");
      return data.access_token;
    } catch (error) {
      console.error("Failed to refresh OAuth token:", error);
      throw new Error(
        `Token refresh failed: ${error instanceof Error ? error.message : "Unknown error"}`
      );
    }
  }

  /**
   * Get valid installation token for user
   * Always generates fresh token (1-hour validity, GitHub App SDK caches internally)
   * Used for: Git operations (push/pull), repo access via GitHub App
   */
  static async getUserInstallationToken(userId: string): Promise<string> {
    const [config] = await db
      .select()
      .from(userConfig)
      .where(eq(userConfig.userId, userId))
      .limit(1);

    if (!config?.githubAppInstallationId) {
      throw new Error("GitHub App not installed. User needs to install GitHub App first.");
    }

    // Generate fresh installation token
    const token = await this.generateInstallationToken(config.githubAppInstallationId);
    return token;
  }

  /**
   * Generate fresh installation access token
   * GitHub App SDK handles caching internally
   */
  private static async generateInstallationToken(installationId: string): Promise<string> {
    try {
      // Generate JWT for app authentication
      const jwt = this.generateJWT();

      // Get installation token
      const response = await fetch(
        `https://api.github.com/app/installations/${installationId}/access_tokens`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${jwt}`,
            Accept: "application/vnd.github.v3+json",
          },
        }
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          `Failed to generate installation token: ${errorData.message || response.statusText}`
        );
      }

      const data = await response.json();
      return data.token;
    } catch (error) {
      console.error("Failed to generate installation token:", error);
      throw new Error(
        `Installation token generation failed: ${error instanceof Error ? error.message : "Unknown error"}`
      );
    }
  }

  /**
   * Generate JWT for GitHub App authentication
   */
  private static generateJWT(): string {
    const now = Math.floor(Date.now() / 1000);

    const payload = {
      iat: now - 60, // Issued 60 seconds in the past
      exp: now + 600, // Expires 10 minutes in the future
      iss: GITHUB_APP_CONFIG.appId,
    };

    return jwt.sign(payload, GITHUB_APP_CONFIG.privateKey, { algorithm: "RS256" });
  }

  /**
   * Smart credential provider
   * Returns appropriate credentials based on context (operation type, repo ownership)
   *
   * @param userId - User ID
   * @param operation - Type of operation: 'git' (push/pull) or 'api' (create repo, etc)
   * @param repoOwner - 'admin' or 'user' (determines which credentials to use)
   */
  static async getCredentials(
    userId: string,
    operation: "git" | "api",
    repoOwner: "admin" | "user"
  ): Promise<GitCredentials> {
    // User repo operations
    if (operation === "git") {
      // Git operations (push/pull) use installation token
      const token = await this.getUserInstallationToken(userId);
      return {
        username: "x-access-token", // Standard for GitHub App tokens
        token,
        type: "user-installation",
      };
    } else {
      // API operations (create repo, etc) use OAuth token
      const token = await this.getUserOAuthToken(userId);
      return {
        username: "oauth2",
        token,
        type: "user-oauth",
      };
    }
  }

  /**
   * Get credentials for Daytona git operations
   * Convenience method that returns username and token directly
   */
  static async getGitCredentials(
    userId: string,
    repoOwner: "admin" | "user"
  ): Promise<{ username: string; token: string }> {
    const creds = await this.getCredentials(userId, "git", repoOwner);
    return {
      username: creds.username,
      token: creds.token,
    };
  }

  /**
   * Check if user has GitHub connected
   */
  static async isGitHubConnected(userId: string): Promise<boolean> {
    const [config] = await db
      .select()
      .from(userConfig)
      .where(eq(userConfig.userId, userId))
      .limit(1);

    return !!config?.githubAppInstallationId && !!config?.githubUserAccessToken;
  }

  /**
   * Get GitHub username for user
   */
  static async getGitHubUsername(userId: string): Promise<string | null> {
    const [config] = await db
      .select()
      .from(userConfig)
      .where(eq(userConfig.userId, userId))
      .limit(1);

    return config?.githubUsername || null;
  }

  /**
   * Get installation ID for user
   */
  static async getInstallationId(userId: string): Promise<string | null> {
    const [config] = await db
      .select()
      .from(userConfig)
      .where(eq(userConfig.userId, userId))
      .limit(1);

    return config?.githubAppInstallationId || null;
  }
}
