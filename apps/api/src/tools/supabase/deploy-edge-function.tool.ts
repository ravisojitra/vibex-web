// let accessToken = null;

//     if (ProjectDatabaseBindingService.isPlatformManaged(projectBindings)) {
//       accessToken = process.env.SUPABASE_MANAGEMENT_API_TOKEN;
//     } else {
//       const connection = await SupabaseConnectionService.getActiveConnectionById(userId, projectBindings.supabaseConnectionId);
//       accessToken = await SupabaseConnectionService.getValidAccessToken(userId, connection.organizationId);
//     }

//     try {
//       // Execute the SQL
//       await SupabaseManagementService.runQuery(
//         accessToken,
//         projectBindings.supabaseProjectRef,
//         sql
//       );

import { tool } from "ai";
import { z } from "zod";
import { ProjectDatabaseBindingService } from "@/features/supabase/services/binding.service";
import type { AgentContext } from "@/features/chat/chat.types";
import { SupabaseConnectionService } from "@/features/supabase/services/token.service";
import { SupabaseManagementService } from "@/features/supabase";
import path from "path";

/**
 * Deploy Edge Function Tool
 * Deploy a Supabase edge function to the Supabase project
 * Uses AI SDK's needsApproval for user confirmation
 */
export const deployEdgeFunctionTool = tool({
    description: `Deploy a Supabase edge function to the Supabase project. Once you create or modify an edge function under supabase/functions/[function_name]/index.ts file, you can use this tool to deploy the edge function.`,
    inputSchema: z.object({
        functionName: z.string().describe("The name of the edge function to deploy. It should be the same as the function name in the index.ts file."),
    }),
    execute: async ({ functionName }, { experimental_context: context }) => {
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

        // If this behavior is not desired, such as in a CI environment, you may skip login by specifying the SUPABASE_ACCESS_TOKEN environment variable in other commands
        try {
            const { sandbox } = context as AgentContext;
            const functionBody = await sandbox.readFile(path.join("supabase/functions", functionName, "index.ts"));
            // Execute the SQL
            const result = await SupabaseManagementService.deployEdgeFunction(
                {
                    accessToken,
                    projectData,
                    projectRef: projectBindings.supabaseProjectRef,
                    functionName,
                    functionBody,
                }
            );
            if (!result.success) {
                return { status: "error", error: `Failed to deploy edge function '${functionName}'. Try running it with CLI command 'npx supabase functions deploy ${functionName} --project-ref ${projectBindings.supabaseProjectRef}'` };
            }
            return { status: "success", message: `Edge function '${functionName}' deployed successfully.` };
        } catch (error) {
            return { status: "error", error: error instanceof Error ? error.message : "Failed to deploy edge function" };
        }
    },
});
