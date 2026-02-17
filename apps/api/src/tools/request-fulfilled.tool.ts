import { tool } from 'ai';
import { z } from 'zod';

export const requestFulfilledTool = tool({
    description: `Call this tool when the user's request has been completely fulfilled and all work is done.
This signals that the coding agent has successfully completed all tasks, fixed all errors, 
and the user's requirements have been met.

CRITICAL: Only call this tool when:
1. All requested features/changes are implemented
2. All errors are resolved
3. All integrations are complete
4. All testing is done (if required)
5. The application is in a working state

Do NOT call this if there are still pending tasks, errors, or incomplete work.`,
    inputSchema: z.object({
        summary: z.string().describe('Should be a single or two sentence summary of what was accomplished always in markdown format'),
    }),
    execute: async ({ summary }) => {
        return {
            success: true,
            summary
        };
    },
});

