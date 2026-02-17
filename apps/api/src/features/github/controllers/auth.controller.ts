import type { Context } from "hono";
import { randomUUID } from "node:crypto";
import { GitHubAppService } from "../services/github-app.service";
import { CredentialProviderService } from "../services/credential-provider.service";
import { GITHUB_APP_CONFIG } from "../config/app.config";
import { getCookie, setCookie } from "hono/cookie";
import { APIError } from "@/lib/errors";

/**
 * GitHub App Authentication Controller
 * Handles GitHub App installation flow endpoints (Orchids-style)
 */

/**
 * GET /github/connect
 * Initiate GitHub OAuth + App Installation flow (like Orchids)
 * Returns authorization URL for frontend to redirect user
 */
export async function connectGitHub(ctx: Context) {
  const { redirectTo } = ctx.req.query();
  const state = randomUUID();

  // Store state in cookie for CSRF protection
  setCookie(ctx, "github_oauth_state", state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "Lax",
    maxAge: 600, // 10 minutes
    path: "/",
  });

  // Store redirectTo URL for post-installation redirect
  if (redirectTo) {
    setCookie(ctx, "github_redirect_to", redirectTo, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "Lax",
      maxAge: 600, // 10 minutes
      path: "/",
    });
  }

  // Build OAuth authorization URL (combines OAuth + Installation like Orchids)
  const params = new URLSearchParams({
    client_id: GITHUB_APP_CONFIG.clientId,
    redirect_uri: `${process.env.BETTER_AUTH_URL || "http://localhost:3001"}/github/callback`,
    scope: "repo,user:email",
    state,
  });

  const authUrl = `https://github.com/login/oauth/authorize?${params.toString()}`;

  return ctx.json({
    success: true,
    data: { url: authUrl },
  });
}

/**
 * GET /github/callback
 * GitHub OAuth callback - handles both OAuth flow and installation
 */
export async function githubCallback(ctx: Context) {
  console.log(ctx.req.query());
  const code = ctx.req.query("code");
  const state = ctx.req.query("state");
  const storedState = getCookie(ctx, "github_oauth_state");
  const redirectTo = getCookie(ctx, "github_redirect_to");

  // Default redirect URL
  const defaultRedirectUrl = `${process.env.FRONT_END_URL}${redirectTo || "/"}`;

  // Validate state for CSRF protection
  if (state && (!storedState || state !== storedState)) {
    console.error("State mismatch - possible CSRF attack");
    return ctx.redirect(`${defaultRedirectUrl}?github_error=invalid_state`);
  }

  if (!code) {
    return ctx.redirect(`${defaultRedirectUrl}?github_error=no_code`);
  }

  try {
    const user: any = ctx.get("user");
    if (!user?.id) {
      return ctx.redirect(`${defaultRedirectUrl}?github_error=not_authenticated`);
    }

    // Exchange code for user access token
    const tokenData = await GitHubAppService.exchangeCodeForToken(code);

    // Get GitHub user info
    const githubUser = await GitHubAppService.getGitHubUser(tokenData.access_token);

    // Get user's installations to find installation ID
    const installations = await GitHubAppService.getUserInstallations(tokenData.access_token);

    // Find installation for our app (should be the first/only one for this user)
    const installation = installations.find((inst: any) => inst.app_id === Number(GITHUB_APP_CONFIG.appId));

    if (!installation) {
      console.error("No installation found for this user");
      // Still store the OAuth token for now
      await GitHubAppService.storeInstallationData(
        user.id,
        "pending", // Will be updated when user installs
        githubUser.login,
        String(githubUser.id),
        tokenData.access_token,
        tokenData.refresh_token,
        tokenData.expires_in
      );

      // Redirect to installation page
      const installUrl = `https://github.com/apps/${GITHUB_APP_CONFIG.appName}/installations/new`;
      return ctx.redirect(installUrl);
    }

    // Store installation data
    await GitHubAppService.storeInstallationData(
      user.id,
      String(installation.id),
      githubUser.login,
      String(githubUser.id),
      tokenData.access_token,
      tokenData.refresh_token,
      tokenData.expires_in
    );

    // Clear cookies
    setCookie(ctx, "github_oauth_state", "", { maxAge: 0, path: "/" });
    setCookie(ctx, "github_redirect_to", "", { maxAge: 0, path: "/" });

    // Redirect to success page
    return ctx.redirect(`${defaultRedirectUrl}?github_connected=true`);
  } catch (error) {
    console.error("GitHub OAuth callback error:", error);

    // Clear cookies on error
    setCookie(ctx, "github_oauth_state", "", { maxAge: 0, path: "/" });
    setCookie(ctx, "github_redirect_to", "", { maxAge: 0, path: "/" });

    return ctx.redirect(`${defaultRedirectUrl}?github_error=true`);
  }
}

/**
 * GET /github/status
 * Check GitHub App connection status
 */
export async function checkGitHubStatus(ctx: Context) {
  const user: any = ctx.get("user");
  if (!user?.id) {
    throw new APIError("unauthorized:api", "User not authenticated");
  }

  try {
    const isConnected = await CredentialProviderService.isGitHubConnected(user.id);
    const username = isConnected
      ? await CredentialProviderService.getGitHubUsername(user.id)
      : null;

    let installationId = null;
    if (isConnected) {
      installationId = await CredentialProviderService.getInstallationId(user.id);
    }

    return ctx.json({
      success: true,
      data: {
        connected: isConnected,
        username,
        installationId,
      },
    });
  } catch (error) {
    console.error("Error checking GitHub status:", error);
    throw new APIError("bad_request:api", "Failed to check GitHub status");
  }
}


/**
 * GET /github/installations
 * Get user's GitHub App installations (for organization selection like Orchids)
 * Returns list of installations with account info
 */
export async function getGitHubInstallations(ctx: Context) {
  const user: any = ctx.get("user");
  if (!user?.id) {
    throw new APIError("unauthorized:api", "User not authenticated");
  }

  try {
    // Check if user has connected GitHub
    const isConnected = await CredentialProviderService.isGitHubConnected(user.id);
    if (!isConnected) {
      return ctx.json({
        success: false,
        error: "GitHub not connected",
        data: {
          connected: false,
          installations: [],
        },
      });
    }

    // Get user's OAuth token to fetch installations
    const oauthToken = await CredentialProviderService.getUserOAuthToken(user.id);

    // Fetch user's installations from GitHub API
    const response = await fetch(
      "https://api.github.com/user/installations",
      {
        headers: {
          Authorization: `Bearer ${oauthToken}`,
          Accept: "application/vnd.github.v3+json",
        },
      }
    );

    if (!response.ok) {
      throw new Error("Failed to fetch installations from GitHub");
    }

    const data = await response.json() as { installations: any[] };

    // Format installations for frontend (similar to Orchids response)
    const installations = data.installations.map((inst: any) => ({
      id: inst.id,
      account: {
        login: inst.account.login,
        type: inst.account.type, // "User" or "Organization"
        avatarUrl: inst.account.avatar_url,
      },
      repositorySelection: inst.repository_selection, // "all" or "selected"
      permissions: inst.permissions,
      createdAt: inst.created_at,
      updatedAt: inst.updated_at,
    }));

    const username = await CredentialProviderService.getGitHubUsername(user.id);

    return ctx.json({
      success: true,
      data: {
        connected: true,
        username,
        installations,
        totalCount: installations.length,
      },
    });
  } catch (error) {
    console.error("Error fetching GitHub installations:", error);
    throw new APIError("bad_request:api", "Failed to fetch GitHub installations");
  }
}
