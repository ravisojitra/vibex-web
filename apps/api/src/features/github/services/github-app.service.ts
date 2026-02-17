import { App } from "@octokit/app";
import { Octokit } from "@octokit/rest";
import { db } from "@/lib/db";
import { userConfig } from "@/lib/schema";
import { eq } from "drizzle-orm";
import * as jwt from "jsonwebtoken";
import { GITHUB_APP_CONFIG } from "../config/app.config";

/**
 * GitHub App Service
 * Handles user installation, authentication, and token management
 */
export class GitHubAppService {
  private static app = new App({
    appId: GITHUB_APP_CONFIG.appId,
    privateKey: GITHUB_APP_CONFIG.privateKey,
  });

  /**
   * Generate JWT for GitHub App authentication
   * Used internally for API calls
   */
  static generateJWT(): string {
    const now = Math.floor(Date.now() / 1000);
    const payload = {
      iat: now - 60, // Issued 60 seconds in the past
      exp: now + 600, // Expires 10 minutes in the future
      iss: GITHUB_APP_CONFIG.appId,
    };

    return jwt.sign(payload, GITHUB_APP_CONFIG.privateKey, { algorithm: "RS256" });
  }

  /**
   * Get installation access token (1 hour validity)
   * Auto-generates fresh token every time (GitHub App SDK handles caching)
   *
   * @param installationId - The installation ID
   * @returns Installation access token
   */
  static async getInstallationToken(installationId: string): Promise<string> {
    try {
      const octokit = await this.app.getInstallationOctokit(Number(installationId));

      // Get token from the authenticated instance
      const { data } = await octokit.request(
        "POST /app/installations/{installation_id}/access_tokens",
        {
          installation_id: Number(installationId),
        }
      );

      return data.token;
    } catch (error: any) {
      console.error("Failed to get installation token:", error);
      throw new Error(`Failed to get installation token: ${error.message}`);
    }
  }

  /**
   * Get valid installation token for user
   * This is the MAIN method to use for git operations
   * Always returns a fresh, valid token
   *
   * @param userId - The user ID
   * @returns Valid installation access token or null if not connected
   */
  static async getValidInstallationToken(userId: string): Promise<string | null> {
    const [config] = await db
      .select()
      .from(userConfig)
      .where(eq(userConfig.userId, userId))
      .limit(1);

    if (!config?.githubAppInstallationId) {
      return null;
    }

    // Always generate fresh token
    const token = await this.getInstallationToken(config.githubAppInstallationId);
    return token;
  }

  /**
   * Exchange OAuth code for user access token
   * Called during installation callback
   *
   * @param code - OAuth code from GitHub
   * @returns Token data including access_token and refresh_token
   */
  static async exchangeCodeForToken(code: string): Promise<{
    access_token: string;
    refresh_token?: string;
    expires_in?: number;
  }> {
    const response = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        client_id: GITHUB_APP_CONFIG.clientId,
        client_secret: GITHUB_APP_CONFIG.clientSecret,
        code,
      }),
    });

    if (!response.ok) {
      throw new Error("Failed to exchange code for token");
    }

    const data = await response.json();

    if (data?.error) {
      throw new Error(`GitHub OAuth error: ${data.error_description || data.error}`);
    }

    return data;
  }

  /**
   * Get user's GitHub installations
   * Used to find the installation ID after OAuth
   *
   * @param userAccessToken - User's access token
   * @returns List of installations
   */
  static async getUserInstallations(userAccessToken: string): Promise<any[]> {
    const octokit = new Octokit({ auth: userAccessToken, app: this.app });
    const { data } = await octokit.apps.listInstallationsForAuthenticatedUser();
    return data.installations;
  }

  /**
   * Get GitHub user info from access token
   *
   * @param accessToken - User's access token
   * @returns User info (login, id)
   */
  static async getGitHubUser(accessToken: string): Promise<{
    login: string;
    id: number;
  }> {
    const octokit = new Octokit({ auth: accessToken });
    const { data } = await octokit.users.getAuthenticated();
    return { login: data.login, id: data.id };
  }

  /**
   * Store GitHub App installation data in database
   *
   * @param userId - User ID
   * @param installationId - Installation ID
   * @param username - GitHub username
   * @param githubUserId - GitHub user ID
   * @param userAccessToken - User access token (optional)
   * @param userRefreshToken - User refresh token (optional)
   * @param expiresIn - Token expiration in seconds (optional)
   */
  static async storeInstallationData(
    userId: string,
    installationId: string,
    username: string,
    githubUserId: string,
    userAccessToken?: string,
    userRefreshToken?: string,
    expiresIn?: number
  ): Promise<void> {
    const [existing] = await db
      .select()
      .from(userConfig)
      .where(eq(userConfig.userId, userId))
      .limit(1);

    const expiresAt = expiresIn
      ? new Date(Date.now() + expiresIn * 1000)
      : undefined;

    if (existing) {
      await db
        .update(userConfig)
        .set({
          githubAppInstallationId: installationId,
          githubUsername: username,
          githubUserId: githubUserId,
          githubUserAccessToken: userAccessToken,
          githubUserRefreshToken: userRefreshToken,
          githubUserTokenExpiresAt: expiresAt,
          githubAppConnectedAt: new Date(),
        })
        .where(eq(userConfig.userId, userId));
    }
  }

  /**
   * Get git credentials for Daytona operations
   * Returns username and fresh installation token
   *
   * @param userId - User ID
   * @returns Git credentials or null if not connected
   */
  static async getGitCredentials(userId: string): Promise<{
    username: string;
    token: string;
  } | null> {
    const token = await this.getValidInstallationToken(userId);
    if (!token) return null;

    return {
      username: "x-access-token", // GitHub App tokens use this as username
      token,
    };
  }

  /**
   * Disconnect GitHub (clear installation data)
   *
   * @param userId - User ID
   */
  static async disconnectGitHub(userId: string): Promise<void> {
    await db
      .update(userConfig)
      .set({
        githubAppInstallationId: null,
        githubUsername: null,
        githubUserId: null,
        githubUserAccessToken: null,
        githubUserRefreshToken: null,
        githubUserTokenExpiresAt: null,
        githubAppConnectedAt: null,
      })
      .where(eq(userConfig.userId, userId));
  }

}
