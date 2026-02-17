import { tool } from "ai";
import { z } from "zod";
import { SupabaseManagementService } from "@/features/supabase/services/management.service";
import { ProjectDatabaseBindingService } from "@/features/supabase/services/binding.service";
import type { AgentContext } from "@/features/chat/chat.types";
import { SupabaseConnectionService } from "@/features/supabase/services/token.service";

/**
 * Apply Migration Tool
 * Runs SQL migration on the configured Supabase project
 * Uses AI SDK's needsApproval for user confirmation
 */
export const applyMigrationTool = tool({
  description: `Apply a SQL migration to the Supabase database.

IMPORTANT: This tool requires user approval before executing.
Always show the SQL to the user and explain what it does.

Use this tool for:

**Database Operations:**
- Create tables, modify tables, add columns, create indexes
- Set up Row Level Security (RLS) policies
- Add foreign key constraints

**Storage Operations (for file/image uploads):**
- Create storage buckets: INSERT INTO storage.buckets (id, name, public) VALUES ('bucket-name', 'bucket-name', true/false);

**Storage SQL Examples:**
-- Create a public bucket for images:
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('images', 'images', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

-- Create a private bucket:
INSERT INTO storage.buckets (id, name, public) VALUES ('documents', 'documents', false);

Best practices:
- Always enable RLS on new tables if required and if the application has auth feature.
- For storage, organize files in folders by user_id: \`{user_id}/filename.[extension]\` if authenticated otherwise random_id/filename.[extension].
- Set appropriate file_size_limit and allowed_mime_types for buckets
- Create corresponding database columns to store file paths/URLs when needed`,
  inputSchema: z.object({
    migrationName: z.string().describe("Short descriptive name for this migration (e.g., 'create_tasks_table')"),
    migrationQuery: z.string().describe("The migration query to execute"),
    description: z.string().describe("Human-readable description of what this migration does"),
  }),

  // This will pause and wait for user approval
  // experimental_toToolResultContent is used by AI SDK to show preview

  execute: async ({ migrationName, migrationQuery, description }, { experimental_context: context }) => {
    const { projectData, userId, projectBindings, sandbox } = context as AgentContext;
    const projectId = projectData?.id;

    if (!projectId) {
      return {
        status: "error",
        error: "No project context available",
      };
    }

    if (!projectBindings) {
      return {
        status: "error",
        error: "No database binding configured for this project",
      };
    }

    if (!projectBindings.supabaseProjectRef) {
      return {
        status: "error",
        error: "No Supabase project reference found",
      };
    }

    let accessToken: string | undefined;

    if (ProjectDatabaseBindingService.isPlatformManaged(projectBindings)) {
      accessToken = process.env.SUPABASE_MANAGEMENT_API_TOKEN;
    } else {
      if (!projectBindings.supabaseConnectionId) {
        return {
          status: "error",
          error: "No Supabase connection ID found",
        };
      }
      const connection = await SupabaseConnectionService.getActiveConnectionById(userId, projectBindings.supabaseConnectionId);
      if (!connection) {
        return {
          status: "error",
          error: "Supabase connection not found",
        };
      }
      accessToken = await SupabaseConnectionService.getValidAccessToken(userId, connection.organizationId);
    }

    if (!accessToken) {
      return {
        status: "error",
        error: "Failed to obtain Supabase access token",
      };
    }

    try {
      // Execute the SQL
      await SupabaseManagementService.runQuery(
        accessToken,
        projectBindings.supabaseProjectRef,
        migrationQuery
      );

      // generate and update supabase project types
      const types = await SupabaseManagementService.generateSupabaseProjectTypes(accessToken, projectBindings.supabaseProjectRef);
      if (types) {
        await sandbox.uploadFile(`lib/supabase/database.types.ts`, types);
      }

      return {
        status: "success",
        migrationName,
        description,
        message: `Migration '${migrationName}' applied successfully.`,
      };
    } catch (error) {
      return {
        status: "error",
        migrationName,
        error: error instanceof Error ? error.message : "Failed to apply migration",
      };
    }
  },
});
