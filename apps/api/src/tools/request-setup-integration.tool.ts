import { tool } from 'ai';
import { z } from 'zod';

/**
 * Tool for requesting integration setup inline in the chat.
 * This tool uses human-in-the-loop pattern - it has no execute function,
 * so the tool call is forwarded to the client for user input.
 *
 * Frontend renders appropriate UI based on integration authType:
 * - APIKEY: Form with password inputs for each requirement
 * - OAUTH_MCP: OAuth connect button that opens popup
 *
 * Frontend responds with:
 * - { status: 'INTEGRATION_CONFIGURED', integrationId, integrationName }
 * - { status: 'INTEGRATION_CANCELLED', integrationId }
 */
export const requestSetupIntegrationTool = tool({
    description: `Request the user to set up an integration that isn't currently connected.

WHEN TO USE:
- User asks for functionality that requires an integration not in the "Connected Integrations" list
- You need to use an integration's tools/SDK but the integration isn't set up

HOW IT WORKS:
1. Call this tool with the integration ID from the "Available Integrations" list
2. Execution pauses - user sees setup UI in chat
3. For API key integrations: User enters credentials in a form
4. For OAuth integrations: User clicks button, completes OAuth in popup
5. Once complete, stream resumes with confirmation
6. You can then use the integration (search_tools for OAuth, or SDK for API key)

IMPORTANT:
- Only request ONE integration at a time
- Use the exact integration ID from the Available list (e.g., "linear", "notion", "resend")
- After setup completes, the integration is immediately usable

Example:
User: "Create a task in Linear for the login bug"
Agent: (checks - linear not in Connected list)
Agent: request_setup_integration({ integrationId: "linear" })
(User completes OAuth popup)
Agent: search_tools({ query: "create issue linear" })
Agent: linear_create_issue({ ... })`,

    inputSchema: z.object({
        integrationId: z.string().describe(
            'The integration ID to set up (e.g., "linear", "notion", "resend"). ' +
            'Must be from the Available Integrations list in your context.'
        ),
    }),

    // No execute function - tool call is forwarded to client for HITL pattern
});
