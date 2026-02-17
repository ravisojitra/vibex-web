import type { Context } from "hono";
import { randomUUID } from "node:crypto";
import { getCookie, setCookie } from "hono/cookie";
import { APIError } from "@/lib/errors";
import { SUPABASE_OAUTH_CONFIG } from "../config/oauth.config";
import { SupabaseConnectionService } from "../services/token.service";
import { SupabaseManagementService } from "../services/management.service";
import { ProjectDatabaseBindingService } from "../services/binding.service";

/**
 * User-Level Supabase Connection Controller
 * Handles OAuth flow for connecting user's Supabase account (not project-specific)
 */

/**
 * GET /api/supabase/user/connect
 * Initiate Supabase OAuth flow at user level
 */
export async function connectSupabase(ctx: Context) {
  const user = ctx.get("user");
  const { redirectTo } = ctx.req.query();

  const state = `${user.id}:${randomUUID()}`;

  // Store state in cookie for CSRF protection
  setCookie(ctx, "supabase_oauth_state", state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "Lax",
    maxAge: 600, // 10 minutes
    path: "/",
  });

  // Store redirectTo URL for post-OAuth redirect
  if (redirectTo) {
    setCookie(ctx, "supabase_redirect_to", redirectTo, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "Lax",
      maxAge: 600,
      path: "/",
    });
  }

  // Build OAuth authorization URL
  const params = new URLSearchParams({
    client_id: SUPABASE_OAUTH_CONFIG.clientId,
    redirect_uri: SUPABASE_OAUTH_CONFIG.redirectUri,
    response_type: "code",
    state,
    scope: "all", // Request all scopes for management API access
  });

  const authUrl = `${SUPABASE_OAUTH_CONFIG.authorizeUrl}?${params.toString()}`;

  return ctx.json({
    success: true,
    data: { url: authUrl },
  });
}

/**
 * GET /api/supabase/user/callback
 * Supabase OAuth callback - exchanges code for tokens and stores at user level
 */
export async function supabaseCallback(ctx: Context) {
  const code = ctx.req.query("code");
  const state = ctx.req.query("state");
  const error = ctx.req.query("error");
  const errorDescription = ctx.req.query("error_description");

  const storedState = getCookie(ctx, "supabase_oauth_state");
  const redirectTo = getCookie(ctx, "supabase_redirect_to");

  // Default redirect URL
  const defaultRedirectUrl = `${process.env.FRONT_END_URL}${redirectTo || "/settings"}`;

  // Handle OAuth errors
  if (error) {
    console.error("Supabase OAuth error:", error, errorDescription);
    clearCookies(ctx);
    return ctx.redirect(
      `${defaultRedirectUrl}?supabase_error=${encodeURIComponent(errorDescription || error)}`
    );
  }

  // Validate state for CSRF protection
  if (!storedState || state !== storedState) {
    console.error("State mismatch - possible CSRF attack");
    clearCookies(ctx);
    return ctx.redirect(`${defaultRedirectUrl}?supabase_error=invalid_state`);
  }

  if (!code) {
    clearCookies(ctx);
    return ctx.redirect(`${defaultRedirectUrl}?supabase_error=no_code`);
  }

  try {
    // Extract userId from state (format: "userId:uuid")
    const userId = state.split(":")[0];

    if (!userId) {
      throw new Error("Invalid state - missing user ID");
    }

    // Exchange code for tokens
    const tokens = await SupabaseConnectionService.exchangeCodeForTokens(code);

    const organizations = await SupabaseManagementService.fetchConnectedOrganizations(tokens.access_token);

    // Store tokens for the conencted organization
    await SupabaseConnectionService.storeConnection(
      userId,
      tokens.access_token,
      tokens.refresh_token,
      tokens.expires_in,
      organizations
    );

    // Clear cookies
    clearCookies(ctx);

    // Redirect to success page
    return ctx.redirect(`${defaultRedirectUrl}?supabase_connected=true`);
  } catch (err) {
    console.error("Supabase OAuth callback error:", err);
    clearCookies(ctx);
    return ctx.redirect(`${defaultRedirectUrl}?supabase_error=auth_failed`);
  }
}

/**
 * GET /api/supabase/user/projects
 * List all Supabase projects for connected user, grouped by organization
 */
export async function listSupabaseProjects(ctx: Context) {
  const user = ctx.get("user");

  try {
    const projectsByOrg = await SupabaseManagementService.getProjectsByOrganization(user.id);

    return ctx.json({
      success: true,
      data: {
        connected: projectsByOrg?.length > 0,
        organizations: projectsByOrg
      },
    });
  } catch (error) {
    console.error("Error listing user Supabase projects:", error);
    throw new APIError("bad_request:api", "Failed to list Supabase projects");
  }
}

/**
 * GET /api/supabase/user/organizations
 * List all Supabase organizations for connected user
 */
export async function listConnectedSupabaseOrganizations(ctx: Context) {
  const user = ctx.get("user");

  try {
    const organizations = await SupabaseConnectionService.getActiveConnections(user.id);
    return ctx.json({
      success: true,
      data: {
        connected: organizations?.length > 0,
        organizations,
      },
    });
  } catch (error) {
    console.error("Error listing Supabase organizations:", error);
    throw new APIError("bad_request:api", "Failed to list Supabase organizations");
  }
}

/**
 * POST /api/supabase/user/disconnect
 * Disconnect user's Supabase account
 */
export async function disconnectSupabaseConnection(ctx: Context) {
  const user = ctx.get("user");
  const connectionId = ctx.req.param("connectionId");

  if (!connectionId) {
    throw new APIError("bad_request:api", "Connection ID is required");
  }

  try {
    // Check if user has any active project bindings using their connection
    const connection = await SupabaseConnectionService.getActiveConnectionById(user.id, connectionId);

    if (connection) {
      const activeBindings = await ProjectDatabaseBindingService.getBindingsByConnection(connection.id);

      if (activeBindings.length > 0) {
        throw new APIError(
          "bad_request:api",
          `Cannot disconnect Supabase. You have ${activeBindings.length} project(s) using this connection. Please disconnect those projects first.`
        );
      }
    }

    await SupabaseConnectionService.revokeConnection(user.id, connectionId);

    return ctx.json({
      success: true,
      data: { disconnected: true },
    });
  } catch (error) {
    console.error("Error disconnecting Supabase:", error);

    if (error instanceof APIError) {
      throw error;
    }

    throw new APIError("bad_request:api", "Failed to disconnect Supabase");
  }
}

/**
 * Helper to clear OAuth cookies
 */
function clearCookies(ctx: Context) {
  setCookie(ctx, "supabase_oauth_state", "", { maxAge: 0, path: "/" });
  setCookie(ctx, "supabase_redirect_to", "", { maxAge: 0, path: "/" });
}
