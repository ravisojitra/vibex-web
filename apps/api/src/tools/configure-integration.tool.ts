import { tool } from 'ai';
import { z } from 'zod';

/**
 * Tool for configuring integrations inline in the chat.
 * This tool uses human-in-the-loop pattern - it has no execute function,
 * so the tool call is forwarded to the client for user input.
 *
 * Frontend should respond with:
 * - { status: 'INTEGRATION_CONFIGURED', integrationId: string }
 * - { status: 'INTEGRATION_CANCELLED' }
 *
 * When configured:
 * 1. For APIKEY integrations: Frontend shows form for API keys
 * 2. For OAUTH_MCP integrations: Frontend shows "Connect with [Service]" button
 * 3. Credentials are stored in database and synced to .env.local
 */
export const configureIntegrationTool = tool({
    description: `Configure an integration inline in the chat.

When this tool is called:
1. Execution pauses and waits for user input
2. Frontend shows appropriate UI based on integration type:
   - APIKEY: Form with fields for API keys (e.g., Resend, Stripe)
   - OAUTH_MCP: "Connect with [Service]" button (e.g., Linear)
3. User provides credentials or completes OAuth flow
4. Credentials are securely stored and synced to .env.local
5. Agent receives confirmation and continues

Use this tool when:
- You need to use an integration that isn't configured yet
- The user asks you to implement features requiring an API key
- You see "requires: ENV_VAR_NAME" in a skill but the integration isn't in "Configured" list

Example workflow:
1. User asks: "Add email notifications for signups"
2. Agent checks skills manifest → finds "resend" skill
3. Agent checks integration status → RESEND_API_KEY not configured
4. Agent calls configure_integration({ integrationId: "resend", reason: "Send welcome emails" })
5. User enters API key → Agent continues implementing

Available integrations: resend, stripe, openai, anthropic, twilio, linear`,

    inputSchema: z.object({
        integrationId: z.string().describe('Integration ID from the registry (e.g., "resend", "stripe", "linear")'),
        reason: z.string().describe('Brief explanation of why this integration is needed (shown to user)'),
    }),
    outputSchema: z.object({
        status: z.enum(['INTEGRATION_CONFIGURED', 'INTEGRATION_CANCELLED']),
        integrationId: z.string().optional(),
    }),
    // No execute function - tool call is forwarded to client for HITL pattern
});
