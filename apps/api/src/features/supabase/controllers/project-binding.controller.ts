import type { Context } from "hono";
import { APIError } from "@/lib/errors";
import { SupabaseConnectionService } from "../services/token.service";
import { SupabaseManagementService } from "../services/management.service";
import { ProjectDatabaseBindingService } from "../services/binding.service";
import { getProjectByIdAction } from "@/features/project/project.actions";

/**
 * Project-Level Supabase Binding Controller
 * Handles linking Supabase projects to platform projects
 */

/**
 * POST /api/supabase/projects/:projectId/link
 * Link an existing user-owned Supabase project to a platform project
 */
export async function linkSupabaseProject(ctx: Context) {
  const user = ctx.get("user");
  const projectId = ctx.req.param("projectId");
  const body = await ctx.req.json();
  const { projectRef, organizationId } = body;

  if (!projectId) {
    throw new APIError("bad_request:api", "Project ID is required");
  }

  if (!projectRef) {
    throw new APIError("bad_request:api", "Supabase project ref is required");
  }

  try {
    // Verify project ownership
    const project = await getProjectByIdAction(projectId);

    // Check if user has Supabase connected
    const connection = await SupabaseConnectionService.getActiveConnectionByOrgId(user.id, organizationId);
    if (!connection) {
      throw new APIError(
        "bad_request:api",
        "Please connect your Supabase account first in settings"
      );
    }

    // Check if already has a binding
    const existingBinding = await ProjectDatabaseBindingService.getProjectBindings(projectId);
    if (existingBinding) {
      throw new APIError(
        "bad_request:api",
        `Project already has a database binding. Disconnect it first to link a different database.`
      );
    }

    // Link the Supabase project
    const binding = await SupabaseManagementService.linkProjectToUserSupabase({
      userId: user.id,
      projectId,
      supabaseRef: projectRef,
      organizationId: connection.organizationId,
      connectionId: connection.id,
    });

    return ctx.json({
      success: true,
      data: {
        project: { ...project, binding }
      },
    });
  } catch (error) {
    console.error("Error linking Supabase project:", error);
    throw new APIError(
      "bad_request:api",
      error instanceof Error ? error.message : "Failed to link Supabase project"
    );
  }
}

/**
 * GET /api/supabase/projects/:projectId/connection-details
 * Get connection details for a project's Supabase binding
 */
export async function getProjectBindingDetails(ctx: Context) {
  const user = ctx.get("user");
  const projectId = ctx.req.param("projectId");

  if (!projectId) {
    throw new APIError("bad_request:api", "Project ID is required");
  }

  try {
    // Verify project ownership
    await getProjectByIdAction(projectId);
    const binding = await ProjectDatabaseBindingService.getProjectBindings(projectId);
    if (!binding) {
      return ctx.json({
        success: true,
        data: {
          connected: false,
        },
      });
    }

    return ctx.json({
      success: true,
      data: binding,
    });
  } catch (error) {
    console.error("Error getting connection details:", error);
    throw new APIError("bad_request:api", "Failed to get connection details");
  }
}

/**
 * POST /api/supabase/projects/:projectId/create-cloud
 * Create a platform-managed Supabase project (Cloud mode)
 */
export async function createCloudSupabaseProject(ctx: Context) {
  const user = ctx.get("user");
  const projectId = ctx.req.param("projectId");

  if (!projectId) {
    throw new APIError("bad_request:api", "Project ID is required");
  }

  try {
    // Verify project ownership
    const project = await getProjectByIdAction(projectId);

    // Check if already has a binding
    const hasBinding = await ProjectDatabaseBindingService.getProjectBindings(projectId);
    if (hasBinding) {
      throw new APIError("bad_request:api", "Project already has a database binding");
    }

    // Create platform-managed Supabase project
    const binding = await SupabaseManagementService.createCloudProject({
      userId: user.id,
      projectId,
      params: {
        name: project.name,
        region: "us-east-1",
      },
    });

    return ctx.json({
      success: true,
      data: {
        project: { ...project, binding },
      },
    });
  } catch (error) {
    console.error("Error creating cloud Supabase project:", error);
    throw new APIError(
      "bad_request:api",
      error instanceof Error ? error.message : "Failed to create cloud database"
    );
  }
}

/**
 * POST /api/supabase/projects/:projectId/claim
 * Claim a platform-managed project (transfer to user's organization)
 */
export async function claimPlatformProject(ctx: Context) {
  try {
    // TODO: Implement claiming logic
    // This depends on Supabase Management API capabilities for org transfer
    // For now, return a placeholder response

    // Option 1: If Supabase supports project transfer between orgs
    // - Use Management API to transfer ownership

    // Option 2: If transfer not supported
    // - Create new project in user's org
    // - Dump schema + data from platform project
    // - Restore to user's project
    // - Update bindings to point to new project
    // - Mark old project for deletion

    return ctx.json({
      success: true,
    });
  } catch (error) {
    console.error("Error claiming platform project:", error);
    throw new APIError(
      "bad_request:api",
      error instanceof Error ? error.message : "Failed to claim project"
    );
  }
}

