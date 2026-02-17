import { tool } from 'ai';
import { z } from 'zod';

/**
 * Tool for requesting environment variables from the user.
 * This tool uses human-in-the-loop pattern - it has no execute function,
 * so the tool call is forwarded to the client for user input.
 * 
 * Frontend should respond with:
 * - { status: 'ENV_VARIABLES_PROVIDED' }
 * - { status: 'ENV_VARIABLES_CANCELLED' }
 */
export const askEnvironmentalVariablesTool = tool(
    {
        description: `Request environment variables from the user. This tool should be called when environment variables are needed for the project.

When this tool is called:
1. The execution pauses and waits for user input
2. Frontend displays a form for the user to enter variable values
3. User provides values or cancels the request
4. Values are automatically saved to .env.local file in the project
5. Agent receives confirmation and continues

Example usage: Call this tool when you need API keys, OAuth credentials, or any 3rd party service tokens.`,
        inputSchema: z.object({
            variable_names: z.array(z.string()).describe('List of environment variable names needed (e.g., ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"])'),
        }),
        inputExamples: [
            {
                input: {
                    variable_names: ['RESEND_API_KEY', 'OPENAI_API_KEY'],
                }
            },
            {
                input: {
                    variable_names: ['ANTHROPIC_API_KEY']
                }
            }
        ],
        outputSchema: z.string(),
    },
    // No execute function - tool call is forwarded to client for HITL pattern
);

