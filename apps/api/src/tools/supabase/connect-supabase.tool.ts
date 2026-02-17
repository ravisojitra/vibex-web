import { tool } from "ai";
import { z } from "zod";

/**
 * Connect Supabase Tool
 * Signals that OAuth flow is needed - frontend will handle the actual OAuth
 */
export const connectSupabaseTool = tool({
  description: `Connect to Supabase by initiating OAuth flow.

Use this tool when:
- User wants to add a database to their project
- Supabase is not yet connected for the current project
- User explicitly asks to connect Supabase

This tool signals the frontend to show the OAuth connection UI.
The frontend will handle OAuth URL generation and the authorization flow.`,

  inputSchema: z.object({}),
  // execute: async (_, { experimental_context: context }) => {
  //   const projectId = (context as any)?.projectData?.id;

  //   if (!projectId) {
  //     return {
  //       status: "error",
  //       error: "No project context available",
  //     };
  //   }

  //   // Check if already connected
  //   const isConnected = await SupabaseTokenService.isConnected(projectId);
  //   if (isConnected) {
  //     const isConfigured = await SupabaseTokenService.isProjectConfigured(projectId);
  //     return {
  //       status: "already_connected",
  //       configured: isConfigured,
  //       message: isConfigured
  //         ? "Supabase is already connected and configured for this project."
  //         : "Supabase is connected. Use list_supabase_projects to see available projects.",
  //     };
  //   }

  //   // Signal that OAuth is needed - frontend will generate the URL
  //   return {
  //     status: "needs_oauth",
  //     projectId,
  //     message: "Please connect your Supabase account to continue.",
  //   };
  // },
});
