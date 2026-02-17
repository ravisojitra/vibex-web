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
export const getDatabaseSchemaTool = tool({
    description: `Get the database context from the Supabase database.`,
    inputSchema: z.object({}),
    execute: async ({ }, { experimental_context: context }) => {
        const { projectData, userId, projectBindings } = context as AgentContext;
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
            const databaseContext = await SupabaseManagementService.getDatabaseContext(
                projectBindings.supabaseProjectRef,
                accessToken
            );

            return {
                status: "success",
                databaseContext,
            };
        } catch (error) {
            return {
                status: "error",
                error: error instanceof Error ? error.message : "Failed to get database context",
            };
        }
    },
});
